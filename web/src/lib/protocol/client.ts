/**
 * A seat's side of the session: talks to the host over one link at a time, keeps its replica
 * in step with the log and sends what the replica owes. Survives links coming and going.
 */
import {
	createEngine,
	seatKey,
	gameAuto,
	loadGame,
	type Autoplay,
	type Engine,
	type Snapshot
} from '#lib/engine/index.js';
import { expiredOffers, markLapsed, offerSeen, type TradeOffer } from '#lib/engine/trade.js';
import type { Link } from '#lib/net/link.js';
import { fromBase64, randomBytes, toBase64 } from './bytes.js';
import type { Dice } from './dice.js';
import {
	checkpointOk,
	entriesOk,
	MAX_PROPOSED,
	REFUSE_CODES,
	type Checkpoint,
	type RefuseCode,
	type PlayerInfo,
	type SeatProfile,
	seatProfile,
	type RoomInfo,
	type ToHost,
	type ToPeer
} from './messages.js';
import { MAX_NAME, cleanText } from '#lib/profile/clean.js';
import { Replica } from './replica.js';
import type { SavedSeat, SeatStore } from './store.js';

/** A move slower than this to be logged is reported in the console (`reportSlow`). */
const SLOW_MOVE_MS = 800;

export type { Autoplay };

/** The longest a bot waits for the host's table to catch up. */
const BOT_HOLD_MS = 15_000;

export interface ClientOptions {
	code: string;
	name: string;
	/** What this seat shows beside its name; bots show none. */
	profile?: SeatProfile;
	clientId: string;
	store: SeatStore | null;
	/** Where this seat's secret and its engine's randomness come from (`dice.ts`). */
	dice?: Dice;
	/** Saved with the seat: a practice table resumes as one. */
	practice?: boolean;
	bot?: Autoplay;
	/** This seat is one of the host's bots, not a person (who may still autoplay in tests). */
	filler?: boolean;
	/** Moves made without asking; defaults to the game's own (`GameModule.auto`). */
	auto?: Autoplay;
	botDelayMs?: number;
	/** Bots wait while this is true (the table is still telling the last move), up to `BOT_HOLD_MS`. */
	botHold?: () => boolean;
	onChange?: () => void;
	/** The link closed or the host said goodbye. */
	onLost?: (reason: string, final: boolean) => void;
	onRefused?: (reason: string, code?: RefuseCode) => void;
	onFork?: (reason: string) => void;
	/** The others voted this seat off the table; it has handed the seat to a bot. */
	onKicked?: () => void;
	/** Our own messages, as they go to the host (the room also gives them to the mesh). */
	onSubmit?: (msgs: Uint8Array[]) => void;
	/** A host this seat must not follow (it was caught censoring). */
	rejectHost?: (seat: number) => boolean;
	/** The account's token for this seat's key, to show in its `Join` (if it's ready by then). */
	badge?: () => string | null;
	/** The skins this seat asks to show, in its `Join` (cosmetic; peers decide what counts). */
	look?: () => string[];
	/** A private table's password, sent with the hello. */
	password?: string;
}

/** How a connection attempt ended. */
export type Welcome = 'welcomed' | 'rejected' | 'closed';

export class Client {
	room: RoomInfo | null = null;
	seat: number | null = null;
	epoch = 0;
	hostSeat = 0;
	started = false;
	players: PlayerInfo[] = [];
	replica: Replica | null = null;
	/** The latest checkpoint our host signed (what we tell peers about where we are). */
	checkpoint: Checkpoint | null = null;
	/** The seat's secret: made up front, so the lobby can get a badge for its key in time. */
	private secret: Uint8Array;
	private link: Link | null = null;
	private lastHeard = 0;
	private lastSubmit = 0;
	/** The move now on its way: when it was asked for, began signing, and went to the host. */
	private timing: { asked: number; began: number; sent: number } | null = null;
	private pumping: Promise<void> = Promise.resolve();
	/** Incoming messages are handled one at a time (a welcome may wait for the engine). */
	private inbox: Promise<void> = Promise.resolve();
	private botTimer: ReturnType<typeof setTimeout> | undefined;
	/** The timer for the next offer expiry. */
	private offerTimer: ReturnType<typeof setTimeout> | undefined;
	private closed = false;
	/** The game has ended (finished, stopped or halted). */
	private over = false;
	private settle: ((w: Welcome) => void) | null = null;
	/** The log length our last hello reported: the host's prefix digest is taken there. */
	private helloHave = 0;
	/** We handed our seat over after the table voted us off. */
	private leftKicked = false;

	constructor(private opts: ClientOptions) {
		this.secret = this.roll('secret');
	}

	private roll(use: string): Uint8Array {
		return this.opts.dice?.(`${this.opts.clientId} ${use}`, 32) ?? randomBytes(32);
	}

	/** Who this seat is to the host: its name, and the secret that proves it is the same player. */
	get who() {
		return { name: this.opts.name, clientId: this.opts.clientId };
	}

	get code() {
		return this.opts.code;
	}

	/** The signing key this seat will join with (hex), once the game's engine is loaded. */
	seatKey(): string | null {
		try {
			return this.room ? seatKey(this.room.game, this.secret) : null;
		} catch {
			return null;
		}
	}

	/** Resumes a seat from storage (before connecting anywhere). The game must be loaded. */
	resume(saved: SavedSeat) {
		const r = saved.record;
		this.room = {
			code: r.code,
			id: r.setup.room,
			game: r.game,
			seats: r.setup.seats,
			config: r.setup.config
		};
		this.seat = r.seat;
		this.epoch = r.epoch;
		this.hostSeat = r.hostSeat;
		this.started = true;
		this.secret = fromBase64(r.secret);
		this.players = r.players.map((p) => ({ ...p, online: false }));
		const engine = createEngine(r.game, r.setup, r.seat, this.secret, this.roll('engine'));
		this.dress(engine);
		this.replica = Replica.resume(
			engine,
			this.opts.store,
			r.code,
			saved.log,
			saved.outbox,
			saved.pending
		);
	}

	/**
	 * Uses `link` to reach the host from now on and says hello. Resolves once the host welcomed
	 * us, we turned it down (`rejectHost`, a version mismatch), or the link closed.
	 */
	connect(link: Link): Promise<Welcome> {
		const old = this.link;
		this.link = link;
		old?.close();
		this.settle?.('closed');
		const result = new Promise<Welcome>((resolve) => (this.settle = resolve));
		this.lastHeard = Date.now();
		link.onMessage = (m) => {
			if (link !== this.link) return;
			this.lastHeard = Date.now();
			this.inbox = this.inbox.then(() => this.handle(link, m as ToPeer)).catch(() => {});
		};
		link.onClose = (reason) => {
			if (link !== this.link) return;
			this.link = null;
			this.settled('closed');
			if (!this.closed) this.opts.onLost?.(reason, false);
		};
		this.helloHave = this.replica?.length ?? 0;
		this.send({
			t: 'hello',
			client: this.opts.clientId,
			name: this.opts.name,
			...(this.opts.profile ? { profile: this.opts.profile } : {}),
			seat: this.started ? this.seat : null,
			bot: !!this.opts.filler,
			have: this.helloHave,
			...(this.opts.password ? { password: this.opts.password } : {})
		});
		return result;
	}

	private settled(w: Welcome) {
		const s = this.settle;
		this.settle = null;
		s?.(w);
	}

	get connected(): boolean {
		return !!this.link?.open;
	}

	/** Ms since the host was last heard from. */
	get silence(): number {
		return Date.now() - this.lastHeard;
	}

	ping() {
		this.send({ t: 'ping' });
	}

	/** Closes the link to the host; `onLost` follows unless the client is closed. */
	dropLink() {
		this.link?.close();
	}

	/** Leaves the current host without telling anyone (`onLost` does not fire). */
	detach() {
		const link = this.link;
		this.link = null;
		link?.close();
		this.settled('closed');
	}

	/** Closes for good: the link, and the engine's wasm memory (nothing reads it again). */
	close() {
		this.closed = true;
		clearTimeout(this.botTimer);
		clearTimeout(this.offerTimer);
		this.dropLink();
		const engine = this.replica?.engine;
		this.replica = null;
		engine?.free();
	}

	snapshot(): Snapshot | null {
		return this.replica?.snapshot() ?? null;
	}

	private send(msg: ToHost) {
		this.link?.send(msg);
	}

	private async handle(link: Link, msg: ToPeer) {
		if (link !== this.link) return;
		switch (msg.t) {
			case 'welcome':
				return this.welcome(link, msg);
			case 'room':
				return this.onRoom(link, msg);
			case 'preview':
				return;
			case 'roster':
				// The host checked them, but a host can't be trusted with what we render.
				if (!Array.isArray(msg.players)) return;
				this.players = msg.players.flatMap((p) => {
					const seat = p?.seat;
					if (!Number.isInteger(seat) || seat < 0 || seat >= 8) return [];
					const profile = seatProfile(p.profile);
					return [
						{
							seat,
							name: cleanText(p.name, MAX_NAME) || `Player ${seat + 1}`,
							...(profile ? { profile } : {}),
							online: p.online === true,
							bot: p.bot === true,
							token: typeof p.token === 'string' ? p.token.slice(0, 64) : ''
						}
					];
				});
				if (msg.started && !this.started) this.begin();
				this.opts.onChange?.();
				return;
			case 'log':
				// A host can't make us decode (or store) something no signed message could be.
				if (!entriesOk(msg.msgs, 256) || !Number.isInteger(msg.from) || msg.from < 0) return;
				this.onLog(msg.from, msg.msgs);
				if (msg.cp && checkpointOk(msg.cp) && this.replica?.length === msg.cp.len) {
					this.checkpoint = msg.cp;
				}
				return;
			case 'propose':
				return this.onPropose(link, msg.from, msg.msgs);
			case 'commit':
				return this.onCommit(msg);
			case 'refuse':
				this.closed = true;
				this.settled('rejected');
				this.opts.onRefused?.(
					typeof msg.reason === 'string' ? msg.reason.slice(0, 200) : 'Refused.',
					REFUSE_CODES.includes(msg.code as RefuseCode) ? msg.code : undefined
				);
				return;
			case 'bye':
				this.closed = true;
				this.dropLink();
				this.opts.onLost?.(typeof msg.reason === 'string' ? msg.reason.slice(0, 200) : '', true);
				return;
			case 'ping':
				return;
		}
	}

	private async welcome(link: Link, msg: Extract<ToPeer, { t: 'welcome' }>) {
		if (this.replica && this.room && msg.room.id !== this.room.id) {
			this.opts.onFork?.('This host is running a different table.');
			return;
		}
		// We promised a later host (`ready`) to take nothing from this one.
		const stale =
			this.started &&
			(msg.epoch < this.epoch || (msg.epoch === this.epoch && msg.hostSeat !== this.hostSeat));
		if (stale || this.opts.rejectHost?.(msg.hostSeat)) {
			this.detach();
			return;
		}
		let build;
		try {
			build = await loadGame(msg.room.game);
		} catch {
			return this.refuseSelf(`This table plays ${msg.room.game}, which this page can't load.`);
		}
		if (link !== this.link) return;
		if (build.engine !== msg.engine) {
			return this.refuseSelf(
				`This table runs version ${msg.engine}; you have ${build.engine}. Reload the page to update (or ask the host to).`
			);
		}
		this.room = msg.room;
		this.seat = msg.seat;
		this.epoch = msg.epoch;
		this.hostSeat = msg.hostSeat;
		if (msg.started && !this.started) this.begin();
		const r = this.replica;
		if (r) {
			// Our log may have grown since the hello; the host's prefix is at what we had then.
			const common = Math.min(this.helloHave, msg.logLen);
			if (msg.prefix !== null && r.digestAt(common) !== msg.prefix) {
				this.opts.onFork?.(
					`The new host's log differs from ours at entry ${common}. The table can't continue.`
				);
				return;
			}
			if (r.length > msg.logLen) {
				const cp = this.checkpoint?.len === r.length ? this.checkpoint : undefined;
				const msgs = r.log.slice(msg.logLen).map(toBase64);
				this.send({ t: 'tail', from: msg.logLen, msgs, cp });
			}
			// The promise `ready` makes must outlive a reload.
			await this.saveRecord().catch(() => {});
			if (link !== this.link || this.closed) return;
			this.send({ t: 'ready', len: r.length, pending: r.held });
			this.submit(r.outbox);
		}
		this.settled('welcomed');
		this.opts.onChange?.();
		this.pump();
	}

	/** Updates this seat's display name before the game starts. */
	rename(name: string) {
		this.opts.name = name;
		if (!this.started && this.connected) this.send({ t: 'rename', name });
	}

	/** Tells the host this seat is given up (before the game starts). */
	giveUpSeat() {
		if (!this.started) this.send({ t: 'leave' });
	}

	/** Resolves once everything queued so far (like saving the seat) is done. */
	settledSoFar(): Promise<void> {
		return this.serial(async () => {});
	}

	private async onRoom(link: Link, msg: Extract<ToPeer, { t: 'room' }>) {
		if (this.started || !msg.room || typeof msg.room.game !== 'string') return;
		if (msg.room.game !== this.room?.game) {
			let build;
			try {
				build = await loadGame(msg.room.game);
			} catch {
				return this.refuseSelf(`This table plays ${msg.room.game}, which this page can't load.`);
			}
			if (link !== this.link || this.started) return;
			if (build.engine !== msg.engine) {
				return this.refuseSelf(
					`This table runs version ${msg.engine}; you have ${build.engine}. Reload the page to update (or ask the host to).`
				);
			}
		}
		this.room = msg.room;
		if (Number.isInteger(msg.seat) && msg.seat! >= 0 && msg.seat! < msg.room.seats) {
			this.seat = msg.seat!;
		}
		this.opts.onChange?.();
	}

	private refuseSelf(reason: string) {
		this.closed = true;
		this.settled('rejected');
		this.dropLink();
		this.opts.onRefused?.(reason);
	}

	/** The game started: sit down with this seat's secret. The game must be loaded. */
	begin() {
		if (!this.room || this.seat === null || this.replica) return;
		this.started = true;
		const setup = {
			room: this.room.id,
			seats: this.room.seats,
			config: this.room.config
		};
		const engine = createEngine(this.room.game, setup, this.seat, this.secret, this.roll('engine'));
		this.dress(engine);
		this.replica = new Replica(engine, this.opts.store, this.code);
		// The seed is stored before anything is signed with it.
		void this.serial(() => this.saveRecord());
		this.pump();
	}

	/**
	 * Puts our look, and the account's badge if one is ready, in our `Join`. Both are cosmetic:
	 * never wait for them, and a bad one only means nothing shown.
	 */
	private dress(engine: Engine) {
		const look = this.opts.look?.() ?? [];
		if (look.length) engine.setLook(look);
		const token = this.opts.badge?.();
		if (token) engine.setBadge(token);
	}

	private async saveRecord() {
		const { room, seat, secret, replica } = this;
		if (!room || seat === null || !secret || !replica || !this.opts.store) return;
		// A resumed log is replayed without passing `onLog`: ask the engine.
		const stage = this.snapshot()?.stage.kind;
		this.over ||= stage === 'done' || stage === 'halted';
		await this.opts.store.save({
			code: room.code,
			game: room.game,
			setup: { room: room.id, seats: room.seats, config: room.config },
			seat,
			secret: toBase64(secret),
			clientId: this.opts.clientId,
			epoch: this.epoch,
			hostSeat: this.hostSeat,
			players: this.players,
			updated: Date.now(),
			over: this.over,
			...(this.opts.practice ? { practice: true } : {})
		});
	}

	/** Stores what the host wants to log next, then tells it so. */
	private async onPropose(link: Link, from: number, msgs: string[]) {
		const r = this.replica;
		if (!r || !Number.isInteger(from) || !entriesOk(msgs, MAX_PROPOSED) || from < r.length) return;
		// We miss entries: the host proposes again once it has sent them.
		if (from > r.length) return this.send({ t: 'sync', have: r.length });
		await r.hold({ epoch: this.epoch, from, msgs });
		if (link === this.link && !this.closed) this.send({ t: 'ack', from });
	}

	/** The host's proposal is in the log: apply it. */
	private onCommit(msg: Extract<ToPeer, { t: 'commit' }>) {
		const r = this.replica;
		if (!r || !Number.isInteger(msg.from) || !Number.isInteger(msg.count)) return;
		const p = r.held;
		if (p?.epoch === this.epoch && p.from === msg.from && p.msgs.length === msg.count) {
			this.onLog(msg.from, p.msgs);
		} else if (r.length < msg.from + msg.count) this.send({ t: 'sync', have: r.length });
		if (msg.cp && checkpointOk(msg.cp) && r.length === msg.cp.len) this.checkpoint = msg.cp;
	}

	/** Applies log entries (from the host, or from a peer once checked against a checkpoint). */
	onLog(from: number, msgs: string[]) {
		const r = this.replica;
		// A closed client (its page left the table) must never act on the log again: a newer one
		// may hold this seat now, and two signing for one seat would fork its chain.
		if (!r || this.closed) return;
		for (let i = 0; i < msgs.length; i++) {
			const res = r.ingest(from + i, fromBase64(msgs[i]));
			if (res === 'gap') {
				this.send({ t: 'sync', have: r.length });
				break;
			}
		}
		this.reportSlow();
		const stage = this.snapshot()?.stage.kind;
		if (!this.over && (stage === 'done' || stage === 'halted')) {
			this.over = true;
			void this.saveRecord();
		}
		this.opts.onChange?.();
		this.pump();
	}

	/**
	 * Says in the console where the time went when one of our moves took long to be logged, so a
	 * slow "Sending" can be traced on the machine it happens on: queued behind earlier work,
	 * signing and saving it, or the host's round trip.
	 */
	private reportSlow() {
		const t = this.timing;
		if (!t || this.busy) return;
		this.timing = null;
		const now = performance.now();
		if (now - t.asked < SLOW_MOVE_MS) return;
		const ms = (a: number, b: number) => `${Math.round(b - a)} ms`;
		console.warn(
			`[agora] a move took ${ms(t.asked, now)}: queued ${ms(t.asked, t.began)}, ` +
				`signed and saved ${ms(t.began, t.sent)}, host round trip ${ms(t.sent, now)}`
		);
	}

	/**
	 * Runs `fn` after everything queued before it. Signing and sending go through here, so the
	 * host always receives a seat's messages in sequence order.
	 */
	private serial<T>(fn: () => Promise<T>): Promise<T> {
		const run = this.pumping.then(fn);
		this.pumping = run.then(
			() => {},
			() => {}
		);
		return run;
	}

	private submit(msgs: Uint8Array[]) {
		if (!msgs.length) return;
		this.lastSubmit = Date.now();
		this.send({ t: 'submit', msgs: msgs.map(toBase64) });
		this.opts.onSubmit?.(msgs);
	}

	/** Passes other seats' messages on to the host (it ignores ones it already logged). */
	relay(msgs: Uint8Array[]) {
		if (msgs.length) this.send({ t: 'submit', msgs: msgs.map(toBase64) });
	}

	/** Sends whatever the replica owes, in order, then lets a bot or auto-move act. */
	pump() {
		void this.serial(async () => {
			const r = this.replica;
			if (!r || this.closed) return;
			this.submit(await r.drain());
			if (this.kickedOff()) return;
			this.autoplay();
		});
	}

	/**
	 * Voted off the table: an honest client hands its seat to a bot at once (until it does, the
	 * table waits on it and refuses its moves). True once that's under way.
	 */
	private kickedOff(): boolean {
		if (this.leftKicked) return true;
		const snap = this.snapshot();
		const me = this.seat;
		// Already handed over: this client is the bot that plays the seat now.
		if (!snap || me === null || !snap.kicked.includes(me) || snap.handedOver.includes(me)) {
			return false;
		}
		this.leftKicked = true;
		void this.serial(async () => {
			const r = this.replica;
			if (r && !this.closed) this.submit([await r.handover()]);
		});
		this.opts.onKicked?.();
		return true;
	}

	/** Votes to remove `seat`'s player. Throws RuleError if the table can't vote on it now. */
	kick(seat: number): Promise<void> {
		return this.serial(async () => {
			const r = this.replica;
			if (!r) return;
			this.submit([await r.kick(seat)]);
			this.opts.onChange?.();
		});
	}

	/**
	 * Resends messages the host hasn't logged after a while (it may have lost them in a host
	 * change). The host ignores ones it already has.
	 */
	resendStale(afterMs: number) {
		const r = this.replica;
		if (r?.outbox.length && Date.now() - this.lastSubmit > afterMs) this.submit(r.outbox);
	}

	/** A move or message of ours is on its way to the log. */
	get busy(): boolean {
		return (this.replica?.outbox.length ?? 0) > 0;
	}

	/**
	 * Withdraws this seat's offers that nobody answered in time, so an idle player (or a bot
	 * waiting on one) can't hold the table up. Offers are the shared `trade` shape; games
	 * without them have none.
	 */
	private expireOffers(snap: Snapshot | null) {
		clearTimeout(this.offerTimer);
		const offers = (snap?.public as { offers?: TradeOffer[] } | null)?.offers;
		if (!snap || !Array.isArray(offers)) return void offerSeen.clear();
		const { expired, nextInMs } = expiredOffers(offers, snap.me, offerSeen, Date.now());
		for (const id of expired) {
			markLapsed(id);
			void this.act({ type: 'withdraw', id }).catch(() => {});
		}
		if (nextInMs !== null && !this.closed)
			this.offerTimer = setTimeout(() => this.expireOffers(this.snapshot()), nextInMs + 50);
	}

	private autoplay() {
		const snap = this.snapshot();
		this.expireOffers(snap);
		// Wait for our last move to be logged before choosing another.
		if (!snap || !snap.legal.length || this.busy) return;
		const auto = (this.opts.auto ?? (this.room ? gameAuto(this.room.game) : undefined))?.(snap);
		if (auto != null) return void this.act(auto).catch(() => {});
		if (!this.opts.bot) return;
		clearTimeout(this.botTimer);
		const since = Date.now();
		const move = () => {
			if (!this.closed && this.opts.botHold?.() && Date.now() - since < BOT_HOLD_MS)
				return void (this.botTimer = setTimeout(move, 150));
			const now = this.snapshot();
			if (this.closed || !now || !now.legal.length || this.busy) return;
			// A game with its own bot (Rust) plays it; the others get the room's bot.
			const own = this.replica?.engine.bot();
			const choice = own ? own.action : this.opts.bot?.(now);
			if (choice != null) void this.act(choice).catch(() => {});
		};
		this.botTimer = setTimeout(move, this.opts.botDelayMs ?? 600);
	}

	/** Signs and sends a move. Throws RuleError. */
	act(action: unknown): Promise<void> {
		const asked = performance.now();
		return this.serial(async () => {
			const r = this.replica;
			if (!r) throw new Error('the game has not started');
			if (this.closed) throw new Error('this seat has left the table');
			const began = performance.now();
			const msg = await r.act(action);
			this.timing = { asked, began, sent: performance.now() };
			this.submit([msg]);
			this.opts.onChange?.();
		});
	}

	/** Quits: the game ends for everyone and this seat forfeits (a signed abort). */
	abort(reason: string): Promise<void> {
		return this.serial(async () => {
			const r = this.replica;
			if (r) this.submit([await r.abort(reason)]);
		});
	}

	/** Votes that `seats` hold up the table. Throws RuleError if the table isn't waiting on them. */
	stall(seats: number[]): Promise<void> {
		return this.serial(async () => {
			const r = this.replica;
			if (!r) return;
			this.submit([await r.stall(seats)]);
			this.opts.onChange?.();
		});
	}

	/** Leaves the seat to a bot (publishing its secret). */
	handover(): Promise<void> {
		return this.serial(async () => {
			const r = this.replica;
			if (r) this.submit([await r.handover()]);
		});
	}
}
