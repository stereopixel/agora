/**
 * The session protocol on a data channel between a player and the host. It only carries the
 * lobby and the signed log; everything that matters for fairness is inside the signed messages
 * (opaque here, base64), which the host can order but not forge.
 */
import { cleanProfile, type PublicProfile } from '#lib/profile/clean.js';
import { isBase64, toHex } from './bytes.js';

/** Matches agora_protocol::PROTOCOL_VERSION (a test checks it against every game module). */
export const PROTOCOL_VERSION = 15;

/** Prefix of every PeerJS id we register: peers on another protocol version never meet. */
export const PEER_PREFIX = `agora-v${PROTOCOL_VERSION}-`;

/** The host's address for a room in a given epoch. Epoch 0 is the original host. */
export function hostId(code: string, epoch: number): string {
	return epoch === 0 ? `${PEER_PREFIX}${code}` : `${PEER_PREFIX}${code}-${epoch}`;
}

/**
 * What a player shows the table beside their name (avatar, title, motto, pinned achievements).
 * Checked by the host and again by every receiver (`seatProfile`): anything odd is dropped.
 */
export type SeatProfile = Omit<PublicProfile, 'name'>;

/** Longest profile a hello may carry, as JSON. */
export const MAX_PROFILE_JSON = 1024;

/** A profile as received from anyone, cleaned; `undefined` if it isn't one at all. */
export function seatProfile(raw: unknown): SeatProfile | undefined {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
	let size: number;
	try {
		size = JSON.stringify(raw).length;
	} catch {
		return undefined;
	}
	if (size > MAX_PROFILE_JSON) return undefined;
	const { avatar, title, motto, pins } = cleanProfile(raw, '');
	return { avatar, title, motto, pins };
}

export interface RoomInfo {
	code: string;
	/** 16 random bytes, hex: binds every signed message to this table. */
	id: string;
	game: string;
	seats: number;
	config: unknown;
}

/**
 * Live read-only summary of a table returned in response to `peek` before a newcomer takes a seat.
 * Carries no secrets (no room id, password, tokens, or other players' profiles).
 */
export interface RoomPreview {
	code: string;
	game: string;
	seats: number;
	config: unknown;
	/** Seated player count (people + bots). */
	players: number;
	/** Display name of the host (seat 0). */
	hostName: string;
	started: boolean;
	locked: boolean;
	private: boolean;
	full: boolean;
}

export interface PlayerInfo {
	seat: number;
	name: string;
	/** Absent for bots and for players who show nothing. */
	profile?: SeatProfile;
	online: boolean;
	bot: boolean;
	/** SHA-256 of the player's client id: a new host checks reconnecting players against it. */
	token: string;
}

export type ToHost =
	| {
			t: 'hello';
			/** Secret per player and room; proves "I am the one who sat here" on reconnect. */
			client: string;
			name: string;
			profile?: SeatProfile;
			/** The seat a player had, when coming back to a started game. */
			seat: number | null;
			bot: boolean;
			/** Log entries the player already holds. */
			have: number;
			/** A private table's password (only asked of newcomers before the game starts). */
			password?: string;
	  }
	/** Read-only lobby summary request (does not claim a seat). */
	| { t: 'peek' }
	/** Update this seated player's display name before the game starts. */
	| { t: 'rename'; name: string }
	/** Gives the seat up before the game starts (a link that just closes may be a reload). */
	| { t: 'leave' }
	| { t: 'submit'; msgs: string[] }
	| { t: 'sync'; have: number }
	/**
	 * Entries the player holds beyond the host's log (after a host change); `cp` is the signed
	 * checkpoint of the host they came from, if the log ends on one.
	 */
	| { t: 'tail'; from: number; msgs: string[]; cp?: Checkpoint }
	/**
	 * After a welcome to a started game: this seat takes no more proposals from earlier epochs, its
	 * log has `len` entries, and `pending` is the last proposal it stored.
	 */
	| { t: 'ready'; len: number; pending: Proposal | null }
	/** The proposal at `from` is stored. */
	| { t: 'ack'; from: number }
	| { t: 'ping' };

export type ToPeer =
	| {
			t: 'welcome';
			room: RoomInfo;
			seat: number;
			epoch: number;
			hostSeat: number;
			started: boolean;
			/** The host's engine build: the joiner loads the game and must match it. */
			engine: string;
			logLen: number;
			/** The host's log digest after `min(have, logLen)` entries, to check a common prefix. */
			prefix: string | null;
	  }
	/** Live table preview for a newcomer peeking from `/join`. */
	| { t: 'preview'; preview: RoomPreview }
	/** Live lobby update when the host changes game, seats, or config before the game starts. */
	| { t: 'room'; room: RoomInfo; engine: string; seat?: number }
	| { t: 'roster'; players: PlayerInfo[]; started: boolean }
	/** Entries the host wants to log next: store them and say so (`ack`), but don't apply them. */
	| { t: 'propose'; from: number; msgs: string[] }
	/** More than half stored the proposal at `from`: its `count` entries are in the log now. */
	| { t: 'commit'; from: number; count: number; cp?: Checkpoint }
	/** Log entries; `cp` is the host's signed checkpoint for the log up to the last of them. */
	| { t: 'log'; from: number; msgs: string[]; cp?: Checkpoint }
	| { t: 'refuse'; reason: string; code?: RefuseCode }
	| { t: 'bye'; reason: string }
	| { t: 'ping' };

/** Why a host turned a player away, for the UI to act on (ask for a password, …). */
export const REFUSE_CODES = ['password', 'removed', 'locked', 'full', 'started', 'busy'] as const;
export type RefuseCode = (typeof REFUSE_CODES)[number];

/** Longest password a private table takes. */
export const MAX_PASSWORD = 64;

/**
 * The host's signature on "my log for `epoch` has `len` entries ending in `digest`". Peers pass
 * these around: they prove where the table is, and let a seat take log entries from a peer
 * (the host may be keeping them from it) once they hash to a digest its host signed.
 */
export interface Checkpoint {
	epoch: number;
	hostSeat: number;
	len: number;
	digest: string;
	/** base64 Ed25519 signature by the host seat (`Engine.signNote`). */
	sig: string;
}

export function checkpointNote(roomId: string, cp: Omit<Checkpoint, 'sig'>): Uint8Array {
	return new TextEncoder().encode(
		`checkpoint|${roomId}|${cp.epoch}|${cp.hostSeat}|${cp.len}|${cp.digest}`
	);
}

/** True if `cp` has the shape of a checkpoint (its signature is checked separately). */
export function checkpointOk(cp: unknown): cp is Checkpoint {
	const c = cp as Checkpoint;
	return (
		typeof c === 'object' &&
		c !== null &&
		Number.isInteger(c.epoch) &&
		c.epoch >= 0 &&
		Number.isInteger(c.hostSeat) &&
		c.hostSeat >= 0 &&
		c.hostSeat < 8 &&
		Number.isInteger(c.len) &&
		c.len >= 0 &&
		typeof c.digest === 'string' &&
		c.digest.length === 64 &&
		c.sig.length <= 100 &&
		isBase64(c.sig)
	);
}

/** Entries a host proposed as the log's next ones, from index `from` on. */
export interface Proposal {
	epoch: number;
	from: number;
	/** Signed messages, base64. */
	msgs: string[];
}

/** Most entries in one proposal. */
export const MAX_PROPOSED = 64;

/** True if `p` has the shape of a proposal. */
export function proposalOk(p: unknown): p is Proposal {
	const c = p as Proposal | null;
	return (
		typeof c === 'object' &&
		c !== null &&
		Number.isInteger(c.epoch) &&
		c.epoch >= 0 &&
		Number.isInteger(c.from) &&
		c.from >= 0 &&
		entriesOk(c.msgs, MAX_PROPOSED) &&
		c.msgs.length > 0
	);
}

/** Largest signed message (agora_protocol MAX_MESSAGE_BYTES = 1 MiB) as base64, with slack. */
const MAX_ENTRY_B64 = 1_450_000;

/**
 * True if `msgs` is an array of at most `max` base64 strings no larger than a signed message
 * can be. Anything else from a peer is dropped before it is decoded or relayed.
 */
export function entriesOk(msgs: unknown, max: number): msgs is string[] {
	return (
		Array.isArray(msgs) &&
		msgs.length <= max &&
		msgs.every((m) => typeof m === 'string' && m.length <= MAX_ENTRY_B64 && isBase64(m))
	);
}

export async function tokenOf(client: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(client));
	return toHex(new Uint8Array(digest));
}

/**
 * Where a seat listens for its peers once the game has started. Derived from the room's secret
 * id, so only players can find it; links still prove the seat with a signed handshake.
 */
export async function meshId(code: string, roomId: string, seat: number): Promise<string> {
	const digest = await crypto.subtle.digest(
		'SHA-256',
		new TextEncoder().encode(`${roomId}/mesh/${seat}`)
	);
	return `${PEER_PREFIX}${code}-m-${toHex(new Uint8Array(digest).slice(0, 6))}`;
}

/** What seats tell each other directly, beside the host (`mesh.ts`). */
export type ToMesh =
	/** Handshake: who I am and a fresh nonce… */
	| { t: 'hi'; seat: number; nonce: string }
	/** …and my signature over both nonces. */
	| { t: 'proof'; sig: string }
	/** Signed log messages: the sender's own, or ones it relays as evidence. */
	| { t: 'msgs'; msgs: string[] }
	/** Where the sender is: the latest checkpoint its host signed. */
	| { t: 'status'; cp: Checkpoint }
	/** Asks for log entries from `from` on. */
	| { t: 'fetch'; from: number }
	/** Entries up to `cp.len`, which the receiver checks against the host's signature. */
	| { t: 'log'; from: number; msgs: string[]; cp: Checkpoint }
	/** The sender caught the host of `epoch` sitting on these messages and left it. */
	| { t: 'depose'; epoch: number; hostSeat: number; msgs: string[] };
