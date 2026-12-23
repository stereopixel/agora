/**
 * The host's side: seats players in the lobby, then orders their signed messages into the log
 * and relays it. It never decides anything about the game: every message it logs is checked
 * against its own seat's replica first, so it never logs what peers would drop.
 */
import type { Link } from '#lib/net/link.js';
import { Bucket } from './bucket.js';
import { fromBase64, sameBytes, toBase64 } from './bytes.js';
import {
	checkpointNote,
	entriesOk,
	MAX_PASSWORD,
	seatProfile,
	tokenOf,
	type RefuseCode,
	type Checkpoint,
	type PlayerInfo,
	type RoomInfo,
	type RoomPreview,
	type ToHost,
	type ToPeer
} from './messages.js';
import { MAX_NAME, cleanText } from '#lib/profile/clean.js';
import type { Replica } from './replica.js';

export interface Timing {
	/** How often each side pings. */
	pingMs: number;
	/** Silence after which a link is considered dead. */
	silenceMs: number;
}

export const DEFAULT_TIMING: Timing = { pingMs: 1500, silenceMs: 6000 };

/** How long a chair in the lobby waits for a player whose link dropped (a reload, a blip). */
export const SEAT_HOLD_MS = 20_000;

/** Links waiting for a seat (or refused one) that a host keeps at once; more are turned away. */
export const MAX_UNSEATED = 16;
/** Per remote link: messages a second on average, and the burst allowed. Above that, it's cut. */
export const LINK_RATE = 100;
export const LINK_BURST = 300;
/** Messages held before there is a log to check them against (lobby, a new host syncing). */
const MAX_BUFFERED = 256;

interface Member {
	link: Link;
	seat: number;
	lastHeard: number;
	/** Heard from since its hello: whatever log it had to add (`tail`) has been taken. */
	spoke: boolean;
	/** A seat in the host's own browser (its player, local bots). */
	local: boolean;
	/** Read-only observer from `/join`, waiting for live table preview updates. */
	peeking: boolean;
	/** Against floods (remote links only). */
	bucket: Bucket;
}

export interface HostOptions {
	room: RoomInfo;
	epoch: number;
	hostSeat: number;
	/** The engine build of the room's game (joiners must match it). */
	engine: string;
	/**
	 * Seats from an earlier epoch, or from this lobby before its host reloaded (names and
	 * tokens); players come back to the same seats.
	 */
	players?: PlayerInfo[];
	started?: boolean;
	/** A private table: newcomers must give this before the game starts. */
	password?: string | null;
	/** Tokens of players already removed. */
	banned?: readonly string[];
	locked?: boolean;
	/** How long a lobby seat is kept for a player who dropped out (`SEAT_HOLD_MS`). */
	seatHoldMs?: number;
	timing?: Timing;
	/** Something worth showing the host (a refused message, a player who couldn't join). */
	onNotice?: (text: string) => void;
	onChange?: () => void;
	/** Misbehaviour, for tests of what peers do about a bad host. */
	adversary?: Adversary;
}

export interface Adversary {
	/** Silently drops these messages instead of logging them (censorship). */
	drop?: (msg: Uint8Array) => boolean;
	/** Stops relaying the log to these seats (starving them). */
	mute?: (seat: number) => boolean;
}

/** How long a closing host's `bye` gets to arrive. */
export const BYE_MS = 200;

/** Compares without stopping at the first difference. */
function samePassword(given: string | undefined, want: string): boolean {
	const a = new TextEncoder().encode(given ?? '');
	const b = new TextEncoder().encode(want);
	let diff = a.length ^ b.length;
	for (let i = 0; i < b.length; i++) diff |= (a[i] ?? 0) ^ b[i];
	return diff === 0;
}

export class Host {
	room: RoomInfo;
	readonly epoch: number;
	readonly hostSeat: number;
	players: (PlayerInfo | null)[];
	started: boolean;
	/** The host seat's replica: the log and the check for what may enter it. */
	replica: Replica | null = null;
	private members = new Set<Member>();
	private timer: ReturnType<typeof setInterval>;
	private timing: Timing;
	private buffered: { member: Member; msg: ToHost }[] = [];
	/** Tokens of players the host removed: they aren't seated again. */
	private banned: Set<string>;
	/** Before the start: since when each absent player (by token) has been gone. */
	private away = new Map<string, number>();
	private password: string | null;
	/** No newcomers at all (players already seated can still reconnect). */
	locked: boolean;
	/**
	 * A new host first collects every peer's log (their `tail`s) before it orders anything
	 * new, so it continues from the longest log anyone holds. Cleared by {@link endSync}.
	 */
	syncing = false;

	constructor(private opts: HostOptions) {
		this.room = opts.room;
		this.epoch = opts.epoch;
		this.hostSeat = opts.hostSeat;
		this.started = opts.started ?? false;
		this.timing = opts.timing ?? DEFAULT_TIMING;
		this.password = opts.password || null;
		this.banned = new Set(opts.banned);
		this.locked = opts.locked ?? false;
		this.players = Array.from({ length: opts.room.seats }, (_, s) =>
			opts.players?.[s] ? { ...opts.players[s], online: false } : null
		);
		for (const p of this.players) if (p) this.away.set(p.token, Date.now());
		this.timer = setInterval(() => this.tick(), this.timing.pingMs);
	}

	/** Seats linked to this host whose logs it has collected. */
	get syncedSeats(): Set<number> {
		return new Set([...this.members].filter((m) => m.seat >= 0 && m.spoke).map((m) => m.seat));
	}

	/** Stops collecting logs and orders what was held back meanwhile. */
	endSync() {
		if (!this.syncing) return;
		this.syncing = false;
		const pending = this.buffered;
		this.buffered = [];
		for (const { member, msg } of pending) void this.handle(member, msg);
	}

	/** Our signed claim of where the log stands. */
	checkpoint(): Checkpoint | null {
		const r = this.replica;
		const digest = r?.digestAt(r.length);
		if (!r || !digest || !this.room) return null;
		const cp = { epoch: this.epoch, hostSeat: this.hostSeat, len: r.length, digest };
		const sig = r.engine.signNote(checkpointNote(this.room.id, cp));
		return { ...cp, sig: toBase64(sig) };
	}

	get full(): boolean {
		return this.players.every((p) => p !== null);
	}

	/** Everyone is here: the game can start. */
	get ready(): boolean {
		return this.players.every((p) => p?.online);
	}

	/** Tokens of removed players, to keep with the lobby. */
	get removed(): string[] {
		return [...this.banned];
	}

	/** Seats connected from other browsers. */
	get remoteOnline(): number {
		return [...this.members].filter((m) => m.seat >= 0 && !m.local).length;
	}

	/** Takes a link from a seat; `local` if it comes from this browser (loopback). */
	attach(link: Link, local = false) {
		const now = Date.now();
		const member: Member = {
			link,
			seat: -1,
			lastHeard: now,
			spoke: false,
			local,
			peeking: false,
			bucket: new Bucket(LINK_RATE, LINK_BURST)
		};
		const unseated = [...this.members].filter((m) => m.seat < 0 && !m.local).length;
		if (!local && unseated >= MAX_UNSEATED) {
			link.send({
				t: 'refuse',
				reason: 'This table is busy. Try again in a moment.',
				code: 'busy'
			});
			setTimeout(() => link.close(), 200);
			return;
		}
		this.members.add(member);
		link.onMessage = (raw) => {
			member.lastHeard = Date.now();
			if (!member.local && !member.bucket.take()) {
				this.opts.onNotice?.(
					member.seat >= 0
						? `Seat ${member.seat + 1} sent too much at once; dropped its connection.`
						: 'Someone sent too much at once; dropped them.'
				);
				member.link.close();
				return;
			}
			void this.handle(member, raw as ToHost);
		};
		link.onClose = () => this.detach(member);
	}

	/**
	 * Removes a player from the lobby (host only, before the game starts): they're told so, and
	 * the same player can't sit down again at this table. Mid-game removal is the table's vote.
	 */
	kick(seat: number): boolean {
		const p = this.players[seat];
		if (this.started || !p || seat === this.hostSeat) return false;
		const member = [...this.members].find((m) => m.seat === seat);
		if (member?.local) return false;
		this.banned.add(p.token);
		this.players[seat] = null;
		if (member) {
			member.seat = -1;
			this.refuse(member, 'The host removed you from the table.', 'removed');
		}
		this.broadcastRoster();
		return true;
	}

	/** Stops (or allows again) newcomers joining; seated players can still reconnect. */
	lock(on: boolean) {
		this.locked = on;
		this.broadcastPreview();
		this.opts.onChange?.();
	}

	/** Sets or clears the table's password before the game starts (host only). */
	setPassword(password: string | null) {
		if (this.started) return;
		const clean = password ? password.trim().slice(0, MAX_PASSWORD) : '';
		this.password = clean || null;
		this.broadcastPreview();
		this.opts.onChange?.();
	}

	/** Synchronously frees a local bot's seat (used when shrinking seats in the lobby). */
	dropLocalBot(seat: number): boolean {
		if (this.started) return false;
		const p = this.players[seat];
		if (!p || !p.bot) return false;
		const member = [...this.members].find((m) => m.seat === seat && m.local);
		if (!member) return false;
		this.members.delete(member);
		member.link.close();
		this.players[seat] = null;
		return true;
	}

	/**
	 * Updates the table's game, seat count, or config before the game starts. Compacts any
	 * seated player above the new seat count into an open lower seat. Returns false if the game
	 * already started or more players are seated than `nextRoom.seats`.
	 */
	configure(nextRoom: RoomInfo, engine: string): boolean {
		if (this.started) return false;
		const occupied = this.players.filter((p): p is PlayerInfo => p !== null);
		if (occupied.length > nextRoom.seats) return false;

		const nextPlayers: (PlayerInfo | null)[] = Array.from({ length: nextRoom.seats }, () => null);
		const overflow: PlayerInfo[] = [];
		for (const p of occupied) {
			if (p.seat < nextRoom.seats) nextPlayers[p.seat] = p;
			else overflow.push(p);
		}
		for (const p of overflow) {
			const slot = nextPlayers.findIndex((s) => s === null);
			if (slot < 0) return false;
			const oldSeat = p.seat;
			p.seat = slot;
			nextPlayers[slot] = p;
			for (const m of this.members) {
				if (m.seat === oldSeat) m.seat = slot;
			}
		}

		this.room = nextRoom;
		this.opts.engine = engine;
		this.players = nextPlayers;

		for (const m of this.members) {
			if (m.seat >= 0) {
				this.send(m, { t: 'room', room: this.room, engine, seat: m.seat });
			}
		}
		this.broadcastRoster();
		return true;
	}

	get isPrivate(): boolean {
		return this.password !== null;
	}

	/** Live read-only summary for `/join` peekers (never exposes secrets or other players). */
	preview(): RoomPreview {
		const players = this.players.filter((p) => p !== null).length;
		const hostName = this.players[this.hostSeat]?.name ?? 'Host';
		return {
			code: this.room.code,
			game: this.room.game,
			seats: this.room.seats,
			config: this.room.config,
			players,
			hostName,
			started: this.started,
			locked: this.locked,
			private: this.isPrivate,
			full: this.full
		};
	}

	private broadcastPreview() {
		let snap: RoomPreview | null = null;
		for (const m of this.members) {
			if (!m.peeking || m.seat >= 0) continue;
			snap ??= this.preview();
			this.send(m, { t: 'preview', preview: snap });
		}
	}

	/** Starts the game once everyone is here. The caller gives the host seat its replica. */
	start(replica: Replica) {
		if (this.started || !this.ready) return;
		this.started = true;
		this.adopt(replica);
		this.broadcastRoster();
	}

	/** Takes over a log: the game's start, or an existing one (a new host after migration). */
	adopt(replica: Replica) {
		this.replica = replica;
		const pending = this.buffered;
		this.buffered = [];
		for (const { member, msg } of pending) void this.handle(member, msg);
	}

	/** With a `reason` the table is over: everyone is told before their link closes. */
	close(reason: string | null) {
		clearInterval(this.timer);
		for (const m of this.members) {
			if (!reason) {
				m.link.close();
				continue;
			}
			this.send(m, { t: 'bye', reason });
			m.link.onMessage = () => {};
			// Closing at once can overtake the message.
			setTimeout(() => m.link.close(), BYE_MS);
		}
		this.members.clear();
	}

	private send(m: Member, msg: ToPeer) {
		m.link.send(msg);
	}

	private tick() {
		const now = Date.now();
		for (const m of this.members) {
			// A seat in this browser can't silently vanish: its silence only means the tab was
			// busy (a long shuffle proof), so only remote links time out.
			if (!m.local && now - m.lastHeard > this.timing.silenceMs) m.link.close();
			else this.send(m, { t: 'ping' });
		}
		if (!this.started) this.freeAbandoned(now);
	}

	/** Gives up on lobby players who didn't come back in time. */
	private freeAbandoned(now: number) {
		const hold = this.opts.seatHoldMs ?? SEAT_HOLD_MS;
		let freed = false;
		for (const p of this.players) {
			if (!p || p.online || now - (this.away.get(p.token) ?? now) < hold) continue;
			this.away.delete(p.token);
			this.players[p.seat] = null;
			freed = true;
		}
		if (freed) this.broadcastRoster();
	}

	private detach(member: Member) {
		if (!this.members.delete(member)) return;
		const p = this.players[member.seat];
		if (!p) return;
		if (this.started) {
			const stillHere = [...this.members].some((m) => m.seat === member.seat);
			p.online = stillHere;
		} else if (member.local) {
			this.players[member.seat] = null;
		} else {
			// Perhaps only a reload: their chair waits a while (`freeAbandoned`).
			p.online = false;
			this.away.set(p.token, Date.now());
		}
		this.broadcastRoster();
	}

	private broadcastRoster() {
		const players = this.players.filter((p): p is PlayerInfo => p !== null);
		for (const m of this.members) {
			if (m.seat >= 0) this.send(m, { t: 'roster', players, started: this.started });
		}
		this.broadcastPreview();
		this.opts.onChange?.();
	}

	private refuse(m: Member, reason: string, code?: RefuseCode) {
		this.send(m, { t: 'refuse', reason, code });
		setTimeout(() => m.link.close(), 200);
	}

	private async handle(member: Member, msg: ToHost) {
		if (typeof msg !== 'object' || msg === null) return;
		switch (msg.t) {
			case 'hello':
				return this.hello(member, msg);
			case 'peek':
				return this.peek(member);
			case 'rename':
				return this.rename(member, msg.name);
			case 'leave':
				return this.left(member);
			case 'ping':
				member.spoke ||= member.seat >= 0;
				return;
		}
		if (member.seat < 0) return;
		member.spoke = true;
		if (!this.replica || (this.syncing && msg.t === 'submit')) {
			if (this.buffered.length < MAX_BUFFERED) this.buffered.push({ member, msg });
			return;
		}
		switch (msg.t) {
			case 'submit':
				if (!entriesOk(msg.msgs, 64)) return;
				return this.submit(msg.msgs.map(fromBase64));
			case 'tail':
				if (!entriesOk(msg.msgs, 20_000) || !Number.isInteger(msg.from) || msg.from < 0) return;
				return this.tail(member, msg.from, msg.msgs.map(fromBase64));
			case 'sync':
				if (!Number.isInteger(msg.have) || msg.have < 0) return;
				return this.sendLog(member, msg.have);
		}
	}

	private peek(member: Member) {
		if (member.seat >= 0) return;
		member.peeking = true;
		this.send(member, { t: 'preview', preview: this.preview() });
	}

	/** A player gave their lobby seat up: free it now. */
	private left(member: Member) {
		if (this.started || member.seat < 0) return;
		this.players[member.seat] = null;
		this.members.delete(member);
		member.link.close();
		this.broadcastRoster();
	}

	private rename(member: Member, raw: unknown) {
		if (this.started || member.seat < 0 || typeof raw !== 'string') return;
		const p = this.players[member.seat];
		if (!p) return;
		p.name = cleanText(raw, MAX_NAME) || `Player ${member.seat + 1}`;
		this.broadcastRoster();
	}

	private async hello(member: Member, msg: Extract<ToHost, { t: 'hello' }>) {
		if (member.seat >= 0) return;
		const wellFormed =
			typeof msg.client === 'string' &&
			msg.client.length <= 128 &&
			typeof msg.name === 'string' &&
			msg.name.length <= 256 &&
			(msg.seat === null || (Number.isInteger(msg.seat) && msg.seat >= 0)) &&
			Number.isInteger(msg.have) &&
			msg.have >= 0 &&
			typeof msg.bot === 'boolean' &&
			(msg.password === undefined ||
				(typeof msg.password === 'string' && msg.password.length <= MAX_PASSWORD));
		// Peers on another protocol version never meet: it is in every PeerJS id (`PEER_PREFIX`).
		if (!wellFormed) return this.refuse(member, 'Malformed hello.');
		const token = await tokenOf(msg.client);
		// The link may have closed while we hashed: seating it now would leave a ghost player.
		if (!this.members.has(member) || member.seat >= 0) return;
		if (this.banned.has(token)) {
			return this.refuse(member, 'The host removed you from this table.', 'removed');
		}
		let seat: number;
		if (msg.seat !== null) {
			const p = this.players[msg.seat];
			if (!p || p.token !== token) return this.refuse(member, 'That seat belongs to someone else.');
			seat = msg.seat;
		} else {
			const mine = this.players.findIndex((p) => p?.token === token);
			if (mine >= 0) seat = mine;
			else if (this.started) {
				return this.refuse(member, 'This game has already started.', 'started');
			} else if (this.locked && !member.local) {
				return this.refuse(member, 'The host locked this table.', 'locked');
			} else if (this.password && !member.local && !samePassword(msg.password, this.password)) {
				this.opts.onNotice?.('Someone tried to join with a wrong password.');
				return this.refuse(
					member,
					msg.password ? 'Wrong password.' : 'This table is private: it needs a password.',
					'password'
				);
			} else {
				seat = this.players.findIndex((p) => p === null);
				if (seat < 0) return this.refuse(member, 'This table is full.', 'full');
			}
		}
		// A player reconnecting replaces their stale link.
		for (const m of this.members) {
			if (m !== member && m.seat === seat) {
				this.members.delete(m);
				m.link.close();
			}
		}
		member.seat = seat;
		const earlier = this.players[seat];
		// Names are fixed once the game starts; a malformed profile leaves just the name.
		const name =
			this.started && earlier
				? earlier.name
				: cleanText(msg.name, MAX_NAME) || `Player ${seat + 1}`;
		const profile = seatProfile(msg.profile);
		this.players[seat] = {
			seat,
			name,
			...(profile ? { profile } : {}),
			online: true,
			// Only the host's own browser runs bots; a seat keeps what it was.
			bot: earlier?.bot ?? (member.local && msg.bot),
			token
		};
		this.away.delete(token);
		const logLen = this.replica?.length ?? 0;
		this.send(member, {
			t: 'welcome',
			room: this.room,
			seat,
			epoch: this.epoch,
			hostSeat: this.hostSeat,
			started: this.started,
			engine: this.opts.engine,
			logLen,
			prefix: this.replica?.digestAt(Math.min(msg.have, logLen)) ?? null
		});
		if (this.started && this.replica && msg.have < logLen) this.sendLog(member, msg.have);
		this.broadcastRoster();
	}

	private sendLog(member: Member, from: number) {
		const log = this.replica?.log ?? [];
		if (from >= log.length || this.opts.adversary?.mute?.(member.seat)) return;
		const cp = this.checkpoint() ?? undefined;
		// Chunks keep single data-channel messages small.
		for (let at = from; at < log.length; at += 32) {
			const msgs = log.slice(at, at + 32).map(toBase64);
			const last = at + 32 >= log.length;
			this.send(member, { t: 'log', from: at, msgs, cp: last ? cp : undefined });
		}
	}

	/** Logs what may be logged, in order, and relays the new entries. */
	private submit(msgs: Uint8Array[]) {
		const replica = this.replica;
		if (!replica) return;
		const from = replica.length;
		const added: string[] = [];
		for (const m of msgs) {
			if (replica.has(m) || this.opts.adversary?.drop?.(m)) continue;
			const why = replica.engine.check(m);
			if (why) {
				this.opts.onNotice?.(`Refused a message: ${why}`);
				continue;
			}
			replica.ingest(replica.length, m);
			added.push(toBase64(m));
		}
		if (added.length) this.relay(from, added);
	}

	private tail(member: Member, from: number, msgs: Uint8Array[]) {
		const replica = this.replica;
		if (!replica) return;
		const start = replica.length;
		const added: string[] = [];
		for (let i = 0; i < msgs.length; i++) {
			const idx = from + i;
			if (idx < replica.length) {
				if (!sameBytes(replica.log[idx], msgs[i])) {
					this.opts.onNotice?.(`Seat ${member.seat + 1} has a different log; ignoring it.`);
					return;
				}
				continue;
			}
			if (idx > replica.length) break;
			const why = replica.engine.check(msgs[i]);
			if (why) {
				this.opts.onNotice?.(`Seat ${member.seat + 1}'s log doesn't continue ours: ${why}`);
				break;
			}
			replica.ingest(idx, msgs[i]);
			added.push(toBase64(msgs[i]));
		}
		if (added.length) this.relay(start, added);
	}

	private relay(from: number, msgs: string[]) {
		const cp = this.checkpoint() ?? undefined;
		for (const m of this.members) {
			if (m.seat >= 0 && !this.opts.adversary?.mute?.(m.seat)) {
				this.send(m, { t: 'log', from, msgs, cp });
			}
		}
		this.opts.onChange?.();
	}
}
