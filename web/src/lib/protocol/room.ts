/**
 * Everything one browser does at a table: host or join, keep a seat (and maybe local bots)
 * connected, keep the host honest, and keep the table going when the host disappears.
 *
 * Host migration: every peer holds the whole log, so any of them can sequence. When the host
 * goes quiet (or is caught censoring), peers look for the next epoch's host at
 * `hostId(code, epoch)`. A host whose page reloads claims the next epoch itself, at once, and the
 * others give it `hostGraceMs` to do so (unless it handed its seat over or was deposed); after
 * that, lower seats claim a free epoch sooner. The signaling server lets only one browser hold an
 * id. Nothing is logged, and nobody takes over, without more than half of the table's people
 * (`quorum.ts`; how is in `host.ts`), so when a table splits only one side plays on. The other
 * shows as `paused` and joins it once it can (`findHost`, `checkLonely`), having logged nothing
 * that would have to be taken back.
 *
 * Before the deal there is no log and no migration: the host keeps the lobby in its browser
 * (`lobbies.ts`) and opens the same one after a reload, while guests keep knocking (`rejoin`) and
 * their chairs wait for them (`SEAT_HOLD_MS`).
 *
 * Consensus: seats tell each other over the mesh which epoch they are in (as checkpoints their
 * host signed). Everyone follows the highest epoch that has a live host it hasn't caught
 * censoring, and a host that hears of a higher epoch stops ordering and steps down. So however
 * the takeover races go, every seat ends on one host and one log.
 *
 * Censorship: seats also send their messages to each other. Each relays what it gets to the
 * host, so to ignore one seat a host has to ignore everyone, and a seat that holds a message the
 * log could take but the host won't (for `censorMs`, while it is caught up and the host is
 * alive) deposes the host: it tells the others, with the message as evidence, and moves on.
 */
import {
	gameBuild,
	gameInfo,
	loadGame,
	seatsOf,
	type Badge,
	type ServerKey,
	type Snapshot
} from '#lib/engine/index.js';
import { loopback, NetError, type Link, type Listener, type Network } from '#lib/net/link.js';
import { Bucket } from './bucket.js';
import { fromBase64, toBase64, toHex } from './bytes.js';
import { diceFor, stream } from './dice.js';
import { Client, type Autoplay, type Welcome } from './client.js';
import { DEFAULT_TIMING, BYE_MS, Host, type Adversary, type Timing } from './host.js';
import { Mesh } from './mesh.js';
import {
	checkpointNote,
	checkpointOk,
	entriesOk,
	hostId,
	type Checkpoint,
	type PlayerInfo,
	type SeatProfile,
	type RefuseCode,
	type RoomInfo,
	type RoomPreview,
	type ToMesh,
	type ToPeer
} from './messages.js';

export type { RoomPreview };
import { hasQuorum, peopleOf } from './quorum.js';
import { messageKey } from './replica.js';
import type { LobbyRecord, LobbyStore } from './lobbies.js';
import { botKey, botStore, type SavedSeat, type SeatStore } from './store.js';

export type RoomPhase =
	| 'connecting'
	| 'lobby'
	| 'playing'
	/** Lost the host; finding it again, or finding or becoming the next one. */
	| 'reconnecting'
	| 'closed'
	| 'failed';

export interface RoomState {
	phase: RoomPhase;
	code: string;
	isHost: boolean;
	epoch: number;
	/** The seat whose browser orders the log now. */
	hostSeat: number;
	seat: number | null;
	room: RoomInfo | null;
	players: PlayerInfo[];
	snapshot: Snapshot | null;
	/** A move of ours is on its way to the log: don't offer another yet. */
	busy: boolean;
	/** Why the room closed or failed, or a passing notice. */
	message: string | null;
	/**
	 * While reconnecting, what for: the host to come back, or our own seat after a reload (null:
	 * whoever hosts next), or enough people for anyone to host.
	 */
	awaiting: 'host' | 'seat' | 'others' | null;
	/** At the table, but half or more of its people are away: nothing can be logged until some return. */
	paused: boolean;
	/** Why the host turned us away, when it said (e.g. `password`: ask for one and retry). */
	refusal: RefuseCode | null;
	/** Host only: the table needs a password / takes no newcomers. */
	private: boolean;
	locked: boolean;
	/** Seats this browser is directly linked to. */
	mesh: number[];
	/** Hosts this browser caught censoring (it won't follow them again). */
	deposed: number[];
	/** Per seat, what its account verifiably owns (null: nothing shown, or not checked out). */
	badges: (Badge | null)[];
	/** Per seat, the skins its `Join` asked to show (unchecked: `skins/resolve.ts` decides). */
	looks: string[][];
	trace: string[];
}

export interface RoomOptions {
	network: Network;
	store: SeatStore;
	/** Bots and tests may skip persistence. */
	name: string;
	/** What this browser's seat shows beside its name (`profile/profile.svelte.ts`). */
	profile?: SeatProfile;
	timing?: Timing;
	botDelayMs?: number;
	/** Bots this browser plays wait while it is true: its table is still telling the last move. */
	botHold?: () => boolean;
	/** How long a seat waits per rank before claiming the host role. */
	claimStepMs?: number;
	/** How long the others leave a vanished host to come back (a reload) before one takes over. */
	hostGraceMs?: number;
	/** Before the start: how long a guest keeps trying to reach a host that dropped out. */
	lobbyWaitMs?: number;
	/** How long a newcomer's first connection is retried. */
	joinRetryMs?: number;
	/** Hosting: how long an absent player's lobby seat is kept (`SEAT_HOLD_MS`). */
	seatHoldMs?: number;
	/** Where a host keeps its lobby, so a reload opens the same one. */
	lobbies?: LobbyStore;
	/** Give up finding a host after this long. */
	giveUpMs?: number;
	connectTimeoutMs?: number;
	/** How long a host may sit on a message the log could take before it is deposed. */
	censorMs?: number;
	/** A practice table (you and this browser's bots): saved as one, so Rejoin finds it. */
	practice?: boolean;
	/** A practice table's seed: its ids, secrets and random bots repeat (ignored elsewhere). */
	seed?: string;
	/** Plays this browser's seat automatically (tests, demo tables). */
	autoplay?: Autoplay;
	/**
	 * Fetches the account's token for this seat's signing key, for what its look needs (null:
	 * none). Asked once, in the lobby; if it isn't back when the game starts, the seat shows none.
	 */
	badge?: (seatKey: string, look: string[]) => Promise<string | null>;
	/** Server keys badges are checked against (from `/config.js`). */
	entitlementKeys?: ServerKey[];
	/** The skins this browser's seat asks to show for a game (read when its `Join` is made). */
	look?: (game: string) => string[];
	/** Hosting: makes the table private. Joining: the password to give. */
	password?: string;
	/** The secret this browser joins a new table with (default: a fresh one each time). */
	clientId?: string;
	/** Tests: the engine build a host announces, and how it misbehaves. */
	engine?: string;
	adversary?: Adversary;
	onChange?: (s: RoomState) => void;
}

/** A page takes a few seconds to load again; a phone longer. */
const HOST_GRACE_MS = 10_000;
const LOBBY_WAIT_MS = 60_000;
const JOIN_RETRY_MS = 10_000;
/** A crashed page's address stays taken until the signaling server notices (`--alive_timeout`). */
const STALE_ID_MS = 70_000;
/** Leaving: how long to wait for our last message to be logged. */
const FLUSH_MS = 3000;
/** An epoch that is taken, but by nobody who answers, is passed over after this long. */
const GHOST_MS = 20_000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A bot that takes any legal move, chosen by `random`. */
const anyMove =
	(random: () => number): Autoplay =>
	(snap) =>
		snap.legal.length ? snap.legal[Math.floor(random() * snap.legal.length)] : null;

/** Random legal move: the default bot. */
export const randomBot: Autoplay = anyMove(Math.random);

/** A message some seat holds that the log hasn't taken. */
interface Evidence {
	msg: Uint8Array;
	/** Since when the log could have taken it (null: it can't right now). */
	since: number | null;
	relayed: boolean;
	added: number;
}

/** Bots get names, like everyone else at the table (the UI marks them as bots). */
const BOT_NAMES = ['Ada', 'Basil', 'Cleo', 'Dex', 'Edda', 'Finn', 'Gus'];

/** How many epochs past the last known one to look through for a host or a free slot. */
const EPOCH_SCAN = 8;
/** How many of them to knock at together. */
const EPOCH_WINDOW = 3;
/** A newcomer looks for a later host if the first address hasn't answered by then. */
const LATER_HOSTS_MS = 1500;
/** After another seat raises the alarm, how long the host gets to log the evidence. */
const DEPOSE_GRACE_MS = 3000;

/**
 * A link to whoever hosts `code`, for someone who only has the code. The first address first (all
 * a lobby has); if nobody is there, the ones hosting moves to once a game has started, together.
 */
async function reach(code: string, network: Network, timeoutMs: number): Promise<Link> {
	const dial = (epoch: number) => network.connect(hostId(code, epoch), timeoutMs);
	const first = dial(0);
	const early = await Promise.race([
		first.catch(() => null),
		sleep(Math.min(LATER_HOSTS_MS, timeoutMs / 2)).then(() => null)
	]);
	if (early) return early;
	const later = Array.from({ length: EPOCH_SCAN }, (_, i) => dial(i + 1));
	let got: Link;
	try {
		got = await Promise.any([first, ...later]);
	} catch {
		// Why the first one failed is what there is to tell.
		return first;
	}
	for (const d of [first, ...later]) {
		void d.then(
			(l) => l !== got && l.close(),
			() => {}
		);
	}
	return got;
}

export class Room {
	phase: RoomPhase = 'connecting';
	message: string | null = null;
	refusal: RefuseCode | null = null;
	trace: string[] = [];
	host: Host | null = null;
	client: Client;
	private listener: Listener | null = null;
	private bots: Client[] = [];
	/** Bots on their way to the host, and when each may try again after failing. */
	private botLinks = new Map<Client, { busy: boolean; retryAt: number }>();
	private timer: ReturnType<typeof setInterval>;
	private destroyed = false;
	/** `leave` is closing the table down. */
	private leaving = false;
	private migrating = false;
	private rejoining = false;
	private awaiting: RoomState['awaiting'] = null;
	private following = false;
	private timing: Timing;
	private lonelySince = 0;
	/** Hosting too few people: how many times we looked whether the others moved on. */
	private lookedAhead = 0;
	/** The lobby as last kept, to write only changes. */
	private kept = '';
	private mesh: Mesh | null = null;
	/** The latest checkpoint each peer reported (verified). */
	private peerCps = new Map<number, Checkpoint>();
	/**
	 * Per peer seat: what it may hand us to relay, and log fetches it may ask for. Seven peers'
	 * relays together stay under the host's per-link limit (`LINK_RATE`), so they can't get our
	 * own link to the host cut.
	 */
	private peerLimits = new Map<number, { relay: Bucket; fetch: Bucket }>();
	private evidence = new Map<string, Evidence>();
	/** The epoch the evidence's clocks run in. */
	private watched = 0;
	private deposed = new Set<number>();
	/**
	 * Seats that said a newer host exists where we then found none: when to believe them again.
	 * Trying costs our link to the host for a while, so each miss doubles the wait; but it may
	 * only have been a split that kept us from it.
	 */
	private noShows = new Map<number, { misses: number; until: number }>();
	/** Log entries a peer is sending us, collected until its checkpoint vouches for them. */
	private fetching: { seat: number; from: number; msgs: string[]; at: number } | null = null;
	/** The look our badge was last asked for (its items depend on it). */
	private badgeLook: string | null = null;
	private badge: string | null = null;
	/** Verified badges, recomputed when another seat joins. */
	private badges: { joined: number; list: (Badge | null)[] } = { joined: -1, list: [] };
	/** Every seat's look, re-read when another seat joins. */
	private looks: { joined: number; list: string[][] } = { joined: -1, list: [] };
	/** Serializes live lobby reconfigurations so WASM loads and bot updates never race. */
	private configuring: Promise<boolean> = Promise.resolve(true);

	private constructor(
		readonly code: string,
		private opts: RoomOptions,
		clientId: string
	) {
		this.timing = opts.timing ?? DEFAULT_TIMING;
		this.client = this.makeClient(opts.name, clientId, opts.store, opts.autoplay ?? null, true);
		this.timer = setInterval(() => this.tick(), this.timing.pingMs);
	}

	private makeClient(
		name: string,
		clientId: string,
		store: SeatStore | null,
		bot: Autoplay | null,
		main = false
	) {
		const client: Client = new Client({
			code: this.code,
			name,
			profile: main ? this.opts.profile : undefined,
			clientId,
			store,
			practice: main ? this.opts.practice : undefined,
			filler: !main,
			dice: diceFor(this.opts),
			bot: bot ?? undefined,
			botDelayMs: this.opts.botDelayMs,
			botHold: this.opts.botHold,
			onChange: () => this.changed(),
			onLost: (reason, final) => (client === this.client ? this.lost(reason, final) : undefined),
			onRefused: (reason, code) =>
				client === this.client ? this.fail(reason, code ?? null) : undefined,
			onFork: (reason) => this.fail(reason),
			onKicked: main ? () => void this.kickedOff() : undefined,
			password: main ? this.opts.password : undefined,
			onSubmit: main
				? (msgs) => this.mesh?.broadcast({ t: 'msgs', msgs: msgs.map(toBase64) })
				: undefined,
			rejectHost: (seat) => this.deposed.has(seat) && this.awaiting !== 'others',
			badge: main ? () => this.badge : undefined,
			look: main
				? () => {
						const game = this.client.room?.game;
						return game && this.opts.look ? this.opts.look(game) : [];
					}
				: undefined
		});
		return client;
	}

	// ---- entry points ------------------------------------------------------------------------

	/** Opens a new table under `code` and seats the host. Throws NetError 'taken'. */
	static async host(
		code: string,
		game: string,
		opts: RoomOptions,
		config?: unknown,
		/** Table size, for games that take a range (the largest by default). */
		seats?: number
	): Promise<Room> {
		const info = gameInfo(game);
		if (!info) throw new Error(`unknown game ${game}`);
		const [min, max] = seatsOf(info, config ?? info.defaultConfig);
		const size = seats && Number.isInteger(seats) ? Math.min(max, Math.max(min, seats)) : max;
		const kept = opts.practice ? null : (opts.lobbies?.load(code) ?? null);
		if (kept && gameInfo(kept.room.game)) return Room.reopen(kept, opts);
		await loadGame(game);
		const dice = diceFor(opts);
		const room = new Room(code, opts, opts.clientId ?? toHex(dice('host', 16)));
		const roomInfo: RoomInfo = {
			code,
			id: toHex(dice('room', 16)),
			game,
			seats: size,
			config: config ?? info.defaultConfig
		};
		try {
			room.listener = await opts.network.listen(hostId(code, 0));
		} catch (e) {
			room.destroy();
			throw e;
		}
		room.becomeHost(new Host(room.hostOptions(roomInfo, 0, 0, undefined, false)));
		return room;
	}

	/** Opens the lobby this browser was hosting again: same room, bots, and everyone's chair. */
	private static async reopen(kept: LobbyRecord, opts: RoomOptions): Promise<Room> {
		const { code } = kept.room;
		await loadGame(kept.room.game);
		const room = new Room(code, { ...opts, password: kept.password ?? undefined }, kept.clientId);
		const t0 = Date.now();
		while (!room.listener) {
			try {
				room.listener = await opts.network.listen(hostId(code, 0));
			} catch (e) {
				// Our own page of a moment ago may still hold it.
				const stale = e instanceof NetError && e.kind === 'taken' && Date.now() - t0 < STALE_ID_MS;
				if (!stale) {
					room.destroy();
					throw e;
				}
				await sleep(room.pause);
			}
		}
		const players = Array.from({ length: kept.room.seats }, (_, s) =>
			kept.players.find((p) => p.seat === s)!
		);
		room.becomeHost(
			new Host({
				...room.hostOptions(kept.room, 0, 0, players, false),
				banned: kept.banned,
				locked: kept.locked
			})
		);
		for (const b of kept.bots) room.seatBot(b.name, b.clientId);
		return room;
	}

	/**
	 * Fetches a live read-only preview of table `code`, whoever hosts it now, without taking a seat. Keeps listening for
	 * updates (game, options, seats, privacy, started) until `close()` is called.
	 */
	static async peek(
		code: string,
		network: Network,
		opts?: {
			timeoutMs?: number;
			onUpdate?: (preview: RoomPreview) => void;
			/** The table went away: `over` if its host closed it, else its link just dropped. */
			onClose?: (over: boolean) => void;
		}
	): Promise<{ preview: RoomPreview; close: () => void }> {
		const timeout = opts?.timeoutMs ?? 8000;
		const link = await reach(code, network, timeout);
		let closed = false;
		let settled = false;
		const close = () => {
			if (closed) return;
			closed = true;
			link.close();
		};
		const preview = await new Promise<RoomPreview>((resolve, reject) => {
			const timer = setTimeout(() => {
				if (settled) return;
				settled = true;
				close();
				reject(new NetError('timeout', 'The table took too long to answer.'));
			}, timeout);
			const done = (fn: () => void) => {
				clearTimeout(timer);
				settled = true;
				fn();
			};
			link.onMessage = (raw) => {
				const msg = raw as ToPeer;
				if (!msg || typeof msg !== 'object') return;
				if (msg.t === 'ping') {
					link.send({ t: 'ping' });
					return;
				}
				if (msg.t === 'bye' && settled && !closed) {
					close();
					opts?.onClose?.(true);
					return;
				}
				if (msg.t === 'refuse') {
					if (!settled) {
						done(() => reject(new NetError('other', msg.reason || 'Could not reach the table.')));
					}
					close();
					return;
				}
				if (msg.t === 'preview' && msg.preview && typeof msg.preview.game === 'string') {
					if (!settled) done(() => resolve(msg.preview));
					else if (!closed) opts?.onUpdate?.(msg.preview);
				}
			};
			link.onClose = (reason) => {
				if (!settled) {
					done(() => reject(new NetError('unavailable', reason || 'Could not reach the table.')));
				} else if (!closed) {
					closed = true;
					opts?.onClose?.(false);
				}
			};
			link.send({ t: 'peek' });
		});
		return { preview, close };
	}

	/** Joins `code`, or resumes this browser's seat there if it has one. */
	static async join(code: string, opts: RoomOptions): Promise<Room> {
		const saved = await opts.store.load(code);
		if (saved) await loadGame(saved.record.game);
		const room = new Room(
			code,
			opts,
			saved?.record.clientId ?? opts.clientId ?? toHex(diceFor(opts)('host', 16))
		);
		if (saved) {
			room.client.resume(saved);
			await room.resumeBots(saved);
			room.phase = 'reconnecting';
			room.awaiting = 'seat';
			room.changed();
			void room.findHost(saved.record.epoch, saved.record.hostSeat, true);
			return room;
		}
		const t0 = Date.now();
		for (;;) {
			try {
				// If the game went on under another host, that one tells us it has started.
				const link = await reach(code, opts.network, opts.connectTimeoutMs ?? 15_000);
				void room.client.connect(link);
				return room;
			} catch (e) {
				// The host may be reloading, or the route may open at the second try.
				if (Date.now() - t0 >= (opts.joinRetryMs ?? JOIN_RETRY_MS)) {
					room.destroy();
					throw e;
				}
				await sleep(room.pause);
			}
		}
	}

	// ---- host --------------------------------------------------------------------------------

	private hostOptions(
		room: RoomInfo,
		epoch: number,
		hostSeat: number,
		players: PlayerInfo[] | undefined,
		started: boolean
	) {
		return {
			room,
			epoch,
			hostSeat,
			players,
			started,
			// Only newcomers to the lobby need it, and only the first host has a lobby.
			password: epoch === 0 && !started ? (this.opts.password ?? null) : null,
			engine: this.opts.engine ?? gameBuild(room.game)?.engine ?? '',
			timing: this.timing,
			seatHoldMs: this.opts.seatHoldMs,
			adversary: this.opts.adversary,
			onNotice: (text: string) => this.notice(text),
			onChange: () => this.changed()
		};
	}

	private becomeHost(host: Host) {
		this.host = host;
		this.lonelySince = Date.now();
		if (this.listener) this.listener.onLink = (link) => host.attach(link);
		const [mine, theirs] = loopback();
		host.attach(theirs, true);
		void this.client.connect(mine);
		if (this.client.replica) host.adopt(this.client.replica);
	}

	get isHost(): boolean {
		return this.host !== null;
	}

	/** The bot a seat of ours gets where the game has none of its own. */
	private fillIn(): Autoplay {
		const { practice, seed } = this.opts;
		return practice && seed ? anyMove(stream(`${seed}\nbot ${this.bots.length}`)) : randomBot;
	}

	/** Seats a bot run by this browser (host only, before the game starts). */
	async addBot(): Promise<void> {
		const host = this.host;
		if (!host || host.started || host.full) return;
		// Its seat is saved beside ours, so a reload (or our host moving on) doesn't lose it.
		this.seatBot(
			BOT_NAMES[this.bots.length % BOT_NAMES.length],
			toHex(diceFor(this.opts)(`bot ${this.bots.length}`, 16))
		);
	}

	/** Sits a bot down at our own table, before the deal. */
	private seatBot(name: string, clientId: string) {
		const bot: Client = this.makeClient(
			name,
			clientId,
			botStore(this.opts.store, () => bot.seat),
			this.fillIn()
		);
		this.bots.push(bot);
		const [mine, theirs] = loopback();
		this.host?.attach(theirs, true);
		void bot.connect(mine);
	}

	/** Brings back the bots this browser ran at the table, saved beside our seat. */
	private async resumeBots(saved: SavedSeat) {
		for (const p of saved.record.players) {
			if (!p.bot || p.seat === saved.record.seat) continue;
			const mine = await this.opts.store.load(botKey(this.code, p.seat)).catch(() => null);
			if (!mine || this.destroyed) continue;
			const bot: Client = this.makeClient(
				p.name,
				mine.record.clientId,
				botStore(this.opts.store, () => bot.seat),
				this.fillIn()
			);
			// It shares our log: whatever it lacks, the host sends it.
			bot.resume({
				record: { ...mine.record, code: this.code },
				log: saved.log,
				outbox: mine.outbox,
				pending: null
			});
			this.bots.push(bot);
		}
	}

	/**
	 * Keeps this browser's bots linked to whoever hosts: through a loopback when we do, over the
	 * network otherwise (after a reload, or once hosting moved to another seat).
	 */
	private connectBots() {
		const c = this.client;
		if (!c.started || this.migrating) return;
		const now = Date.now();
		for (const bot of this.bots) {
			if (bot.connected || bot.seat === null) continue;
			const gone = c.snapshot()?.handedOver.includes(bot.seat);
			if (gone) continue;
			const state = this.botLinks.get(bot) ?? { busy: false, retryAt: 0 };
			this.botLinks.set(bot, state);
			if (state.busy || now < state.retryAt) continue;
			const host = this.host;
			if (host) {
				const [mine, theirs] = loopback();
				host.attach(theirs, true);
				void bot.connect(mine);
				continue;
			}
			if (!c.connected) continue;
			state.busy = true;
			const epoch = c.epoch;
			void (async () => {
				try {
					const link = await this.opts.network.connect(
						hostId(this.code, epoch),
						this.opts.connectTimeoutMs
					);
					if (this.destroyed) return link.close();
					const got = await bot.connect(link);
					if (got !== 'welcomed') state.retryAt = Date.now() + 3000;
				} catch {
					state.retryAt = Date.now() + 3000;
				} finally {
					state.busy = false;
				}
			})();
		}
	}

	/** Removes a player from the lobby; they can't sit down here again (host only). */
	kick(seat: number): boolean {
		const host = this.host;
		if (!host || host.started) return false;
		// One of our own bots: just stop it.
		const bot = this.bots.find((b) => b.seat === seat);
		if (bot) {
			// Its loopback closes, which frees the seat and tells everyone.
			bot.close();
			this.bots = this.bots.filter((b) => b !== bot);
			return true;
		}
		return host.kick(seat);
	}

	/** Stops (or allows again) newcomers joining the lobby (host only). */
	lock(on: boolean) {
		this.host?.lock(on);
	}

	/** Sets or clears a private table's password before the game starts (host only). */
	setPassword(password: string | null) {
		if (!this.host || this.host.started) return;
		this.opts.password = password || undefined;
		this.host.setPassword(password);
	}

	/** Updates this player's display name before the game starts. */
	rename(name: string) {
		this.opts.name = name;
		this.client.rename(name);
	}

	/** Fills all remaining empty seats with local bots (host only, before start). */
	async fillBots(): Promise<void> {
		const host = this.host;
		if (!host || host.started) return;
		const empty = host.players.filter((p) => p === null).length;
		for (let i = 0; i < empty; i++) await this.addBot();
	}

	/**
	 * Ensures `target` local bots are seated (for Practice mode when seat count or game changes).
	 * Trims excess bots from the highest seats down, or adds bots to reach `target`.
	 */
	async syncBots(target: number): Promise<void> {
		const host = this.host;
		if (!host || host.started) return;
		const want = Math.max(0, Math.min(target, host.room.seats - 1));
		while (this.bots.length > want) {
			const victim = [...this.bots].sort((a, b) => (b.seat ?? -1) - (a.seat ?? -1))[0];
			if (!victim) break;
			this.bots = this.bots.filter((b) => b !== victim);
			if (victim.seat !== null) host.dropLocalBot(victim.seat);
			victim.close();
		}
		while (this.bots.length < want && !host.full) {
			await this.addBot();
		}
		this.changed();
	}

	/**
	 * Updates the lobby's game, seat count, or config before the game starts (host only).
	 * Drops excess local bots if shrinking seats; refuses if more human players are seated than
	 * the new game/size allows.
	 */
	configure(next: {
		game?: string;
		seats?: number;
		config?: Record<string, unknown>;
	}): Promise<boolean> {
		const run = this.configuring.then(() => this.applyConfigure(next));
		this.configuring = run.catch(() => false);
		return run;
	}

	private async applyConfigure(next: {
		game?: string;
		seats?: number;
		config?: Record<string, unknown>;
	}): Promise<boolean> {
		const host = this.host;
		if (!host || host.started || this.destroyed) return false;
		const switching = next.game !== undefined && next.game !== host.room.game;
		const game = next.game ?? host.room.game;
		const info = gameInfo(game);
		if (!info) return false;
		const config = next.config ?? (switching ? { ...info.defaultConfig } : host.room.config);
		const [min, max] = seatsOf(info, config);
		const humans = host.players.filter((p) => p !== null && !p.bot).length;
		if (humans > max) return false;
		const asked = next.seats ?? (switching ? (info.defaultSeats ?? max) : host.room.seats);
		const seats = Math.min(max, Math.max(min, humans, asked));

		if (switching) {
			await loadGame(game);
			if (this.destroyed || !this.host || this.host.started) return false;
		}
		const engine = this.opts.engine ?? gameBuild(game)?.engine ?? '';

		// Drop excess local bots (preferring those above the new seat count) so shrinking fits.
		const occupiedCount = () => host.players.filter((p) => p !== null).length;
		while (occupiedCount() > seats && this.bots.length > 0) {
			const victim = [...this.bots].sort((a, b) => (b.seat ?? -1) - (a.seat ?? -1))[0];
			if (!victim) break;
			this.bots = this.bots.filter((b) => b !== victim);
			if (victim.seat !== null) host.dropLocalBot(victim.seat);
			victim.close();
		}

		const nextRoom: RoomInfo = {
			code: host.room.code,
			id: host.room.id,
			game,
			seats,
			config
		};
		const ok = host.configure(nextRoom, engine);
		if (ok && this.opts.practice) {
			await this.syncBots(seats - 1);
		}
		return ok;
	}

	/**
	 * Votes to remove `seat`'s player mid-game. Once every other person agrees, their client
	 * hands the seat to a bot; this browser's own bots vote with it.
	 */
	async voteKick(seat: number) {
		if (!this.client.started) return;
		await this.client.kick(seat);
		for (const b of this.bots) {
			if (b.seat !== null && b.seat !== seat) await b.kick(seat).catch(() => {});
		}
	}

	/** The table voted us off: our client handed the seat to a bot; leave quietly. */
	private async kickedOff() {
		this.phase = 'closed';
		this.message = 'The other players voted you off the table. A bot plays your seat now.';
		this.changed();
		await this.flushed();
		await this.opts.store.remove(this.code);
		this.host?.close(null);
		this.destroy();
		this.phase = 'closed';
		this.changed();
	}

	/** Deals the cards once everyone is here (host only). */
	start() {
		const host = this.host;
		if (!host || host.started || !host.allHere) return;
		// The host seat sits down first, so its replica can check everything that follows.
		this.client.players = host.players.filter((p): p is PlayerInfo => p !== null);
		this.client.begin();
		const replica = this.client.replica;
		if (replica) host.start(replica);
		// The seat's own record brings the table back from here on.
		void this.client.settledSoFar().then(() => this.opts.lobbies?.remove(this.code));
	}

	/** Stops hosting (another host took over); our seat carries on as a guest. */
	private stepDown() {
		this.host?.close(null);
		this.host = null;
		this.listener?.close();
		this.listener = null;
	}

	// ---- losing and finding the host -----------------------------------------------------------

	private lost(reason: string, final: boolean) {
		if (this.destroyed || this.leaving) return;
		// The host closed the table for good: nothing to come back to.
		if (final) void this.opts.store.remove(this.code).catch(() => {});
		if (final) {
			this.phase = 'closed';
			this.message = reason;
			this.changed();
			return;
		}
		if (!this.client.started) {
			void this.rejoin();
			return;
		}
		if (this.isHost || this.following) return;
		void this.findHost(this.client.epoch, this.client.hostSeat, false);
	}

	/** A breath between two tries. */
	private get pause(): number {
		return Math.min(1000, (this.opts.claimStepMs ?? 2000) / 2);
	}

	/**
	 * Before the deal: gets back to a host whose link dropped. It may be reloading, and our chair
	 * waits for us there. (Or it dealt meanwhile and then reloaded: look one epoch on too.)
	 */
	private async rejoin() {
		if (this.rejoining || this.destroyed) return;
		this.rejoining = true;
		this.phase = 'reconnecting';
		this.awaiting = 'host';
		this.changed();
		const t0 = Date.now();
		// (Refused meanwhile: `fail` moved the phase on.)
		const trying = () => !this.destroyed && this.phase === 'reconnecting';
		try {
			while (trying()) {
				const got = await this.tryAny([0, 1]);
				if (!trying()) return;
				if (got?.answer === 'welcomed') {
					this.phase = 'lobby';
					this.changed();
					return;
				}
				if (Date.now() - t0 > (this.opts.lobbyWaitMs ?? LOBBY_WAIT_MS)) {
					this.phase = 'closed';
					this.message =
						"The host's connection dropped before the game started, and they didn't come back.";
					this.changed();
					return;
				}
				await sleep(this.pause);
			}
		} finally {
			this.rejoining = false;
		}
	}

	/**
	 * Knocks at several epochs together (an id nobody holds may take seconds to say so) and
	 * follows the first host that answers; null if none does. A host that comes up while we knock
	 * gets the knock: the signaling server holds it for a few seconds.
	 */
	private async tryAny(epochs: number[]): Promise<{ epoch: number; answer: Welcome } | null> {
		const knocks = new Map(
			epochs.map((epoch) => [
				epoch,
				this.opts.network
					.connect(hostId(this.code, epoch), this.opts.connectTimeoutMs ?? 5000)
					.catch((err: Error) => void this.trace.push(`epoch ${epoch}: ${err.message}`))
					.then((link) => ({ epoch, link: link ?? null }))
			])
		);
		const hangUp = () => knocks.forEach((k) => void k.then(({ link }) => link?.close()));
		while (knocks.size) {
			const { epoch, link } = await Promise.race(knocks.values());
			knocks.delete(epoch);
			if (!link) continue;
			const answer = await this.greet(link);
			if (answer === 'closed' && !this.destroyed) continue;
			hangUp();
			return { epoch, answer };
		}
		return null;
	}

	/** Connects our seat to whoever holds `epoch`'s host id; how that went. */
	private async tryEpoch(epoch: number): Promise<Welcome | 'nobody'> {
		const timeout = this.opts.connectTimeoutMs ?? 5000;
		let link;
		try {
			link = await this.opts.network.connect(hostId(this.code, epoch), timeout);
		} catch (err) {
			this.trace.push(`epoch ${epoch}: ${(err as Error).message}`);
			return err instanceof NetError && err.kind === 'unavailable' ? 'nobody' : 'closed';
		}
		return this.greet(link);
	}

	/** Says hello over `link`; 'closed' too if nobody answers in time. */
	private async greet(link: Link): Promise<Welcome> {
		if (this.destroyed) {
			link.close();
			return 'closed';
		}
		const answer = await Promise.race([
			this.client.connect(link),
			sleep(this.opts.connectTimeoutMs ?? 5000).then(() => 'timeout' as const)
		]);
		if (answer === 'timeout') {
			this.client.detach();
			return 'closed';
		}
		return answer;
	}

	/**
	 * Finds whoever hosts the table now, or becomes the host. `deadSeat` hosted `epoch` and is
	 * presumed gone. Looks through the next epochs for a host it may follow; failing that,
	 * claims the first free one (lower seats sooner, and all of them only once the host had its
	 * time to come back). If we were the host ourselves, we take the next epoch right away.
	 */
	private async findHost(epoch: number, deadSeat: number, resuming: boolean) {
		if (this.migrating || this.destroyed) return;
		this.migrating = true;
		const seats = this.client.room?.seats ?? 0;
		const me = this.client.seat ?? 0;
		const order = Array.from({ length: seats }, (_, s) => s).filter(
			(s) => s !== deadSeat && !this.deposed.has(s)
		);
		const rank = Math.max(0, order.indexOf(me));
		const t0 = Date.now();
		const step = this.opts.claimStepMs ?? 2000;
		// Epochs held by a host we won't follow (caught censoring): look past them.
		const skip = new Set<number>();
		const comeback = resuming && deadSeat === me;
		// Nobody to wait for: it was caught censoring, or a bot plays its seat now.
		const gone =
			this.deposed.has(deadSeat) || !!this.client.snapshot()?.handedOver.includes(deadSeat);
		const grace = gone
			? 0
			: (this.opts.hostGraceMs ?? HOST_GRACE_MS) - (resuming ? 0 : this.client.silence);
		// A seat coming back from storage may be far behind: it lets the others claim first.
		const wait = comeback ? 0 : Math.max(0, grace, resuming ? seats * step : 0) + rank * step;
		this.phase = 'reconnecting';
		this.awaiting = resuming ? 'seat' : grace > 0 ? 'host' : null;
		this.changed();
		try {
			// Never the same epoch again: whatever we ordered last may not have been saved.
			if (comeback && (await this.claim(epoch + 1)) !== 'taken') return;
			while (!this.destroyed && !this.host) {
				// Someone may already be hosting: the old host (only our link broke), the old host
				// come back, or a new one.
				const next = Array.from({ length: EPOCH_SCAN + 1 }, (_, i) => epoch + i)
					.filter((e) => !skip.has(e))
					.slice(0, EPOCH_WINDOW);
				const got = await this.tryAny(next);
				if (this.destroyed || (this.phase as RoomPhase) === 'failed') return;
				if (got?.answer === 'welcomed') {
					this.phase = 'playing';
					this.changed();
					return;
				}
				if (got?.answer === 'rejected') {
					skip.add(got.epoch);
					continue;
				}
				const waited = Date.now() - t0;
				// The first epoch past the dead one is the one to claim.
				const free = next.find((e) => e > epoch);
				// Hosting takes more than half of the table: with fewer in reach, wait for the others.
				const enough = comeback || this.enough([me, ...(this.mesh?.live() ?? [])]);
				if (waited >= wait && !enough && this.awaiting !== 'others') {
					this.awaiting = 'others';
					// Too few to do without anyone, a host we left included.
					skip.clear();
					this.changed();
				}
				if (free !== undefined && waited >= wait && enough) {
					if (this.awaiting === 'host' || this.awaiting === 'others') {
						this.awaiting = null;
						this.changed();
					}
					if ((await this.claim(free)) !== 'taken') return;
					// Taken, but by a page that died: the signaling server hasn't noticed yet.
					if (waited > Math.max(wait, GHOST_MS)) skip.add(free);
				}
				if (enough && Date.now() - t0 > (this.opts.giveUpMs ?? 120_000)) {
					this.fail('Lost the table: nobody could take over as host.');
					return;
				}
				await sleep(this.pause * (this.awaiting === 'others' ? 3 : 1));
			}
		} finally {
			this.migrating = false;
		}
	}

	/** Tries to become the host of `epoch`; 'taken' if we didn't (someone is, or signaling failed). */
	private async claim(epoch: number): Promise<'ours' | 'taken'> {
		let listener: Listener;
		try {
			listener = await this.opts.network.listen(hostId(this.code, epoch));
		} catch (err) {
			if (!(err instanceof NetError && err.kind === 'taken')) {
				this.trace.push(`claim ${epoch}: ${(err as Error).message}`);
			}
			return 'taken';
		}
		if (this.destroyed || this.host) {
			listener.close();
			return 'ours';
		}
		this.listener = listener;
		this.promote(epoch);
		return 'ours';
	}

	/** This seat becomes the host of `epoch`. */
	private promote(epoch: number) {
		const c = this.client;
		const room = c.room;
		if (!room || c.seat === null) return;
		const players = Array.from(
			{ length: room.seats },
			(_, s) =>
				c.players.find((p) => p.seat === s) ?? {
					seat: s,
					name: `Player ${s + 1}`,
					online: false,
					bot: false,
					token: ''
				}
		);
		const host = new Host(this.hostOptions(room, epoch, c.seat, players, true));
		host.syncing = true;
		this.lookedAhead = 0;
		this.becomeHost(host);
		this.phase = 'playing';
		// Our own table back after a reload: nothing to tell.
		if (c.hostSeat === c.seat) this.changed();
		else this.notice(`You're hosting now (the previous host left).`);
	}

	/** Moves to the host of a higher epoch a peer told us about (stepping down if we host). */
	private async follow(epoch: number, claimant?: number) {
		if (this.following || this.migrating || this.destroyed) return;
		this.following = true;
		try {
			const got = await this.tryEpoch(epoch);
			if (got === 'welcomed') {
				if (this.host) {
					this.stepDown();
					this.notice('Another player took over hosting.');
				}
				this.phase = 'playing';
				this.changed();
				return;
			}
			if (claimant !== undefined) {
				const misses = Math.min(6, (this.noShows.get(claimant)?.misses ?? 0) + 1);
				const until = Date.now() + this.timing.silenceMs * 2 ** misses;
				this.noShows.set(claimant, { misses, until });
			}
			if (this.host) {
				// Nobody there after all: back to our own seat, if trying cost it.
				if (!this.client.connected) {
					const [mine, theirs] = loopback();
					this.host.attach(theirs, true);
					void this.client.connect(mine);
				}
			} else if (!this.client.connected && this.phase !== 'failed') {
				// Trying it cost us the link to our host: find it again.
				this.following = false;
				void this.findHost(this.client.epoch, -1, false);
			}
		} finally {
			this.following = false;
		}
	}

	/** Whether anyone but us still plays here (not bots, not seats left to one). */
	private get hasOthers(): boolean {
		const c = this.client;
		const left = c.snapshot()?.handedOver ?? [];
		return c.players.some((p) => p.seat !== c.seat && !p.bot && !left.includes(p.seat));
	}

	/** Are the people in `seats` more than half of the table's? */
	private enough(seats: number[]): boolean {
		const c = this.client;
		return hasQuorum(peopleOf(c.players, c.snapshot()), seats);
	}

	/** At the table with too few people for anything to be logged. */
	private get paused(): boolean {
		const c = this.client;
		if (!c.started || this.phase !== 'playing' || c.snapshot()?.stage.kind !== 'playing')
			return false;
		return !this.enough(c.players.filter((p) => p.online || p.seat === c.seat).map((p) => p.seat));
	}

	/**
	 * A host with too few people may be the stale one: its laptop slept, or its network dropped,
	 * and the others moved on. It can't log anything meanwhile; it looks for them a few epochs on
	 * and joins them there.
	 */
	private async checkLonely() {
		const host = this.host;
		if (!host || !host.started || this.migrating || this.following) return;
		const now = Date.now();
		const lonely = this.hasOthers && (this.paused || host.remoteOnline === 0);
		if (!lonely) {
			this.lonelySince = now;
			this.lookedAhead = 0;
			return;
		}
		if (now - this.lonelySince < this.timing.silenceMs * 2) return;
		this.lonelySince = now;
		await this.follow(host.epoch + 1 + (this.lookedAhead++ % EPOCH_WINDOW));
	}

	// ---- the mesh and the watchdog -------------------------------------------------------------

	private ensureMesh() {
		const c = this.client;
		if (this.mesh || !c.started || !c.replica || !c.room || c.seat === null) return;
		this.mesh = new Mesh({
			network: this.opts.network,
			code: this.code,
			roomId: c.room.id,
			seat: c.seat,
			seats: c.room.seats,
			engine: () => this.client.replica?.engine ?? null,
			// Bots in the host's browser and handed-over seats have no mesh to dial.
			person: (s) =>
				!(this.client.snapshot()?.handedOver ?? []).includes(s) &&
				!this.client.players.some((p) => p.seat === s && p.bot),
			silenceMs: this.timing.silenceMs * 2,
			connectTimeoutMs: this.opts.connectTimeoutMs ?? 5000,
			onMessage: (from, msg) => this.onMesh(from, msg),
			onChange: () => this.changed()
		});
		void this.mesh.start();
	}

	private verifyCp(cp: Checkpoint): boolean {
		const r = this.client.replica;
		const room = this.client.room;
		if (!r || !room || !checkpointOk(cp)) return false;
		const { sig, ...body } = cp;
		return r.engine.verifyNote(cp.hostSeat, checkpointNote(room.id, body), fromBase64(sig));
	}

	private onMesh(from: number, msg: ToMesh) {
		const r = this.client.replica;
		if (!r) return;
		switch (msg.t) {
			case 'msgs':
			case 'depose': {
				if (!entriesOk(msg.msgs, 64) || !this.limits(from).relay.take()) return;
				const fresh = msg.msgs.map(fromBase64).filter((m) => !r.has(m));
				const now = Date.now();
				const censorMs = this.opts.censorMs ?? 10_000;
				for (const m of fresh) {
					const e = this.note(m);
					// An alarm: give our host a short grace to log it, then leave it too.
					if (msg.t === 'depose' && r.check(m) === null) {
						e.since = Math.min(e.since ?? now, now - censorMs + DEPOSE_GRACE_MS);
					}
				}
				this.client.relay(fresh);
				return;
			}
			case 'status':
				if (!this.verifyCp(msg.cp)) return;
				this.peerCps.set(from, msg.cp);
				return this.consider(from, msg.cp);
			case 'fetch':
				if (!this.limits(from).fetch.take()) return;
				return this.serveLog(from, msg.from);
			case 'log':
				return this.takeLog(from, msg);
		}
	}

	private limits(seat: number) {
		let l = this.peerLimits.get(seat);
		if (!l) {
			l = { relay: new Bucket(10, 30), fetch: new Bucket(1, 3) };
			this.peerLimits.set(seat, l);
		}
		return l;
	}

	private note(msg: Uint8Array): Evidence {
		const key = messageKey(msg);
		let e = this.evidence.get(key);
		if (!e) {
			e = { msg, since: null, relayed: false, added: Date.now() };
			this.evidence.set(key, e);
		}
		return e;
	}

	/** A peer's checkpoint: follow a newer epoch, or fetch log our host hasn't sent us. */
	private consider(from: number, cp: Checkpoint) {
		const c = this.client;
		if (this.deposed.has(cp.hostSeat)) {
			// We left it, but too few came with us to go on without it. Then it wasn't as bad as we
			// thought (the network was), and waiting apart would help nobody.
			if (cp.epoch <= c.epoch || !this.paused) return;
			this.deposed.delete(cp.hostSeat);
		}
		if (cp.epoch > c.epoch) {
			if (Date.now() >= (this.noShows.get(cp.hostSeat)?.until ?? 0))
				void this.follow(cp.epoch, cp.hostSeat);
			return;
		}
		const r = c.replica;
		const sameHost = cp.epoch === c.epoch && cp.hostSeat === c.hostSeat;
		if (!r || !sameHost || cp.len <= r.length || this.isHost) return;
		// Our host may just not have reached us yet; ask the peer if it stays that way.
		const f = this.fetching;
		if (f && Date.now() - f.at < this.timing.silenceMs) return;
		this.fetching = { seat: from, from: r.length, msgs: [], at: Date.now() };
		this.mesh?.send(from, { t: 'fetch', from: r.length });
	}

	private serveLog(to: number, from: number) {
		const r = this.client.replica;
		const cp = this.client.checkpoint;
		if (!r || !cp || !Number.isInteger(from) || from < 0 || from >= cp.len) return;
		const log = r.log.slice(0, cp.len);
		for (let at = from; at < log.length; at += 32) {
			const msgs = log.slice(at, at + 32).map(toBase64);
			this.mesh?.send(to, { t: 'log', from: at, msgs, cp });
		}
	}

	/** Collects entries a peer sends; applies them once they hash to its host's checkpoint. */
	private takeLog(from: number, msg: Extract<ToMesh, { t: 'log' }>) {
		const f = this.fetching;
		const r = this.client.replica;
		if (!f || !r || f.seat !== from || !entriesOk(msg.msgs, 32)) return;
		if (msg.from !== f.from + f.msgs.length || f.msgs.length > 20_000) return;
		f.msgs.push(...msg.msgs);
		if (!checkpointOk(msg.cp) || f.from + f.msgs.length < msg.cp.len) return;
		this.fetching = null;
		const cp = msg.cp;
		const c = this.client;
		if (cp.epoch !== c.epoch || cp.hostSeat !== c.hostSeat || !this.verifyCp(cp)) return;
		if (f.from !== r.length) return;
		const entries = f.msgs.slice(0, cp.len - f.from);
		if (r.digestWith(entries.map(fromBase64)) !== cp.digest) return;
		this.client.onLog(f.from, entries);
		c.checkpoint = cp;
	}

	/** Deposes a host that sits on messages the log could take. */
	private watch() {
		const c = this.client;
		const r = c.replica;
		if (!r || this.host || this.migrating || this.following || !this.mesh) return;
		if (r.snapshot().stage.kind !== 'playing') return;
		const now = Date.now();
		// A new host answers for its own time only: not for how long a move waited on the last one.
		if (this.watched !== c.epoch) {
			this.watched = c.epoch;
			for (const e of this.evidence.values()) e.since = null;
		}
		const censorMs = this.opts.censorMs ?? 10_000;
		for (const m of r.outbox) this.note(m);
		const owed: Evidence[] = [];
		for (const [key, e] of this.evidence) {
			if (r.has(e.msg) || now - e.added > 20 * censorMs) {
				this.evidence.delete(key);
				continue;
			}
			if (r.check(e.msg) !== null) {
				e.since = null;
				continue;
			}
			e.since ??= now;
			owed.push(e);
			if (!e.relayed && now - e.since > censorMs / 2) {
				e.relayed = true;
				c.relay([e.msg]);
			}
		}
		// A host that can't reach enough people can log nothing, and isn't to blame; unless we can.
		if (this.paused && !this.enough([c.seat ?? -1, ...this.mesh.live()])) {
			for (const e of this.evidence.values()) e.since = null;
			return;
		}
		const caughtUp = [...this.peerCps.values()].every(
			(cp) => cp.epoch !== c.epoch || cp.hostSeat !== c.hostSeat || cp.len <= r.length
		);
		const hostAlive = c.connected && c.silence < this.timing.silenceMs;
		const overdue = owed.filter((e) => now - (e.since ?? now) >= censorMs);
		if (!overdue.length || !caughtUp || !hostAlive) return;
		const seat = c.hostSeat;
		this.deposed.add(seat);
		this.mesh.broadcast({
			t: 'depose',
			epoch: c.epoch,
			hostSeat: seat,
			msgs: overdue.slice(0, 64).map((e) => toBase64(e.msg))
		});
		for (const e of this.evidence.values()) e.since = null;
		this.notice(`The host (seat ${seat + 1}) wasn't passing on moves, so the table moved on.`);
		c.dropLink();
	}

	// ---- moves ---------------------------------------------------------------------------------

	act(action: unknown): Promise<void> {
		return this.client.act(action);
	}

	/**
	 * Leaves the table. `bot`: a bot plays this seat on (its cards become visible to everyone);
	 * `end`: the game ends for everyone and this seat forfeits.
	 */
	async leave(mode: 'bot' | 'end' = 'end', reason = 'left the table') {
		const live = this.client.started && this.client.snapshot()?.stage.kind === 'playing';
		// Too few of us to end it for everyone: the others may be playing on without us.
		const paused = this.paused;
		if (live) {
			await (mode === 'bot' ? this.client.handover() : this.client.abort(reason)).catch(() => {});
		}
		// Give the message a moment to be logged (and, from the host, to reach everyone).
		if (live) await this.flushed();
		else if (!this.isHost && !this.client.started) {
			// The host hangs up on us: don't knock again.
			this.leaving = true;
			this.client.giveUpSeat();
			await sleep(BYE_MS);
		}
		// From here on, what the closing table tells our own seat is no news.
		this.leaving = true;
		this.opts.lobbies?.remove(this.code);
		const bye = (mode === 'bot' && live) || paused ? null : 'The host closed the table.';
		if (this.host) {
			this.host.close(bye);
			if (bye) await sleep(BYE_MS);
		}
		// Shut down first: a late welcome must not save the seat again.
		this.destroy();
		await this.opts.store.remove(this.code);
		this.phase = 'closed';
		this.changed();
	}

	/**
	 * Votes to end the game because `seats` hold up the table. It ends once every other seat
	 * still played by a person agrees; this browser's own bots vote with it.
	 */
	async voteStall(seats: number[]) {
		if (!this.client.started) return;
		await this.client.stall(seats);
		for (const b of this.bots) {
			if (b.seat !== null && !seats.includes(b.seat)) await b.stall(seats).catch(() => {});
		}
	}

	/** Waits until our last message is logged, or it is clear that it won't be soon. */
	private async flushed() {
		const t0 = Date.now();
		while (this.client.busy && Date.now() - t0 < FLUSH_MS) await sleep(50);
		await sleep(300);
	}

	/** Drops everything without a word, as if the tab closed. */
	destroy() {
		this.destroyed = true;
		clearInterval(this.timer);
		this.host?.close(null);
		this.listener?.close();
		this.mesh?.close();
		this.client.close();
		for (const b of this.bots) b.close();
	}

	// ---- bookkeeping ---------------------------------------------------------------------------

	private tick() {
		const c = this.client;
		// The host's own seat pings too: the host drops any remote link that goes quiet. When this
		// browser is the host, its link is a loopback: silence only means the tab was busy (a
		// long shuffle proof), and dropping it would cut the host off from its own seat.
		if (c.connected) {
			c.ping();
			if (!this.host && c.silence > this.timing.silenceMs) c.dropLink();
		}
		const bots = this.bots;
		for (const b of bots) if (b.connected) b.ping();
		c.resendStale(this.timing.silenceMs / 2);
		for (const b of bots) b.resendStale(this.timing.silenceMs / 2);
		this.connectBots();
		this.ensureMesh();
		if (this.mesh) {
			this.mesh.tick();
			// A host vouches for its own epoch at once, even before it has logged anything.
			const cp = this.host?.started ? this.host.checkpoint() : c.checkpoint;
			if (cp) this.mesh.broadcast({ t: 'status', cp });
		}
		this.watch();
		void this.checkLonely();
	}

	private notice(text: string) {
		this.message = text;
		this.changed();
	}

	private fail(reason: string, code: RefuseCode | null = null) {
		this.phase = 'failed';
		this.message = reason;
		this.refusal = code;
		this.changed();
	}

	state(): RoomState {
		const c = this.client;
		let phase = this.phase;
		if (phase === 'connecting' && c.room) phase = 'lobby';
		if (phase === 'lobby' && c.started) phase = 'playing';
		this.phase = phase;
		const players = this.host
			? this.host.players.filter((p): p is PlayerInfo => p !== null)
			: c.players;
		const snapshot = c.snapshot();
		const joined = snapshot?.fingerprints.filter(Boolean).length ?? 0;
		return {
			phase,
			code: this.code,
			isHost: this.isHost,
			epoch: c.epoch,
			hostSeat: c.hostSeat,
			seat: c.seat,
			room: c.room,
			players,
			snapshot,
			busy: c.busy,
			message: this.message,
			awaiting: phase === 'reconnecting' ? this.awaiting : null,
			paused: this.paused,
			refusal: this.refusal,
			private: this.host?.isPrivate ?? false,
			locked: this.host?.locked ?? false,
			mesh: this.mesh?.live() ?? [],
			deposed: [...this.deposed],
			badges: this.verifiedBadges(joined),
			looks: this.seatLooks(joined),
			trace: this.trace.slice(-20)
		};
	}

	private verifiedBadges(joined: number): (Badge | null)[] {
		const engine = this.client.replica?.engine;
		const keys = this.opts.entitlementKeys ?? [];
		if (!engine || keys.length === 0) return [];
		if (joined !== this.badges.joined) {
			this.badges = { joined, list: engine.badges(keys) };
		}
		return this.badges.list;
	}

	private seatLooks(joined: number): string[][] {
		const engine = this.client.replica?.engine;
		if (!engine) return [];
		if (joined !== this.looks.joined) this.looks = { joined, list: engine.looks() };
		return this.looks.list;
	}

	/**
	 * Asks for this seat's badge for its current look (again, if the look changed in the lobby).
	 * Cheap to call often: nothing happens unless the look differs from the last one asked for.
	 */
	refreshBadge() {
		const game = this.client.room?.game;
		if (!game || !this.opts.badge || this.client.started) return;
		const look = this.opts.look?.(game) ?? [];
		const asked = `${game}:${look.join(' ')}`;
		const key = asked === this.badgeLook ? null : this.client.seatKey();
		if (!key) return;
		this.badgeLook = asked;
		this.opts
			.badge(key, look)
			.then((b) => {
				if (this.badgeLook === asked) this.badge = b;
			})
			.catch(() => {});
	}

	/** Keeps the lobby we host up to date in this browser, for a reload. */
	private keepLobby() {
		const host = this.host;
		const { lobbies, practice } = this.opts;
		if (!host || host.started || !lobbies || practice || this.leaving || this.destroyed) return;
		const { clientId } = this.client.who;
		const record = {
			room: host.room,
			clientId,
			password: this.opts.password ?? null,
			locked: host.locked,
			banned: host.removed,
			players: host.players.filter((p): p is PlayerInfo => p !== null),
			bots: this.bots.map((b) => b.who)
		};
		const now = JSON.stringify(record);
		if (now === this.kept) return;
		this.kept = now;
		lobbies.save({ ...record, at: Date.now() });
	}

	private changed() {
		this.refreshBadge();
		this.keepLobby();
		this.opts.onChange?.(this.state());
	}
}
