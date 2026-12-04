/**
 * Direct links between the seats of a started table, beside the star through the host. The
 * host still orders the log; the mesh is how seats keep it honest. They pass each other their
 * own messages (so a host must ignore everyone to censor one seat), say where their log stands,
 * hand over log entries a host kept from someone, and raise the alarm about a censoring host.
 *
 * Each human seat listens at `meshId(code, roomId, seat)` and dials every higher seat. A link
 * counts only once both ends have signed the other's nonce with their seat key, so nobody can
 * speak for a seat they don't hold.
 */
import type { Engine } from '#lib/engine/index.js';
import type { Link, Listener, Network } from '#lib/net/link.js';
import { fromBase64, isBase64, randomBytes, toBase64 } from './bytes.js';
import { meshId, type ToMesh } from './messages.js';

export interface MeshOptions {
	network: Network;
	code: string;
	roomId: string;
	seat: number;
	seats: number;
	/** Our seat's engine, for signing and checking handshakes. */
	engine: () => Engine | null;
	/** Seats that have a person in them (bots run inside the host's browser have no mesh). */
	person: (seat: number) => boolean;
	silenceMs: number;
	connectTimeoutMs: number;
	/** A message from a verified peer seat. */
	onMessage: (from: number, msg: ToMesh) => void;
	onChange?: () => void;
}

interface Peer {
	link: Link;
	seat: number;
	mine: string;
	theirs: string | null;
	verified: boolean;
	lastHeard: number;
}

/** Retry a dial at most this often per seat. */
const REDIAL_MS = 3000;

export class Mesh {
	private listener: Listener | null = null;
	/** A listen in flight: ticks don't start another (a late failure would drop a live one). */
	private listening: Promise<void> | null = null;
	private peers = new Map<number, Peer>();
	private pending = new Set<Peer>();
	private lastDial = new Map<number, number>();
	private closed = false;

	constructor(private opts: MeshOptions) {}

	/** Listens for lower seats; call {@link tick} regularly to dial the higher ones. */
	start(): Promise<void> {
		if (this.listener) return Promise.resolve();
		this.listening ??= this.listen().finally(() => (this.listening = null));
		return this.listening;
	}

	private async listen() {
		const id = await meshId(this.opts.code, this.opts.roomId, this.opts.seat);
		let listener: Listener;
		try {
			listener = await this.opts.network.listen(id);
		} catch {
			// Taken (a stale tab of ours) or no signaling: try again on a later tick.
			return;
		}
		if (this.closed) return listener.close();
		this.listener = listener;
		listener.onLink = (link) => this.adopt(link, null);
	}

	/** Seats with a verified link right now. */
	live(): number[] {
		return [...this.peers.values()].filter((p) => p.verified).map((p) => p.seat);
	}

	send(seat: number, msg: ToMesh) {
		const p = this.peers.get(seat);
		if (p?.verified) p.link.send(msg);
	}

	broadcast(msg: ToMesh) {
		for (const p of this.peers.values()) if (p.verified) p.link.send(msg);
	}

	/** Dials missing higher seats, drops silent links, re-listens if that failed. */
	tick() {
		if (this.closed) return;
		const now = Date.now();
		if (!this.listener) void this.start();
		for (const p of [...this.peers.values(), ...this.pending]) {
			if (now - p.lastHeard > this.opts.silenceMs) p.link.close();
		}
		for (let s = this.opts.seat + 1; s < this.opts.seats; s++) {
			if (this.peers.has(s) || !this.opts.person(s)) continue;
			if (now - (this.lastDial.get(s) ?? 0) < REDIAL_MS) continue;
			this.lastDial.set(s, now);
			void this.dial(s);
		}
	}

	private async dial(seat: number) {
		try {
			const id = await meshId(this.opts.code, this.opts.roomId, seat);
			const link = await this.opts.network.connect(id, this.opts.connectTimeoutMs);
			if (this.closed || this.peers.has(seat)) return link.close();
			this.adopt(link, seat);
		} catch {
			// Not there yet; the next tick tries again.
		}
	}

	/** Starts the handshake on a new link. `seat` is who we dialled, or null if they dialled. */
	private adopt(link: Link, seat: number | null) {
		// A link can still arrive after close (a connection the network delivers a moment late).
		if (this.closed) return link.close();
		const peer: Peer = {
			link,
			seat: seat ?? -1,
			mine: toBase64(randomBytes(16)),
			theirs: null,
			verified: false,
			lastHeard: Date.now()
		};
		this.pending.add(peer);
		if (seat !== null) this.peers.set(seat, peer);
		link.onMessage = (raw) => {
			peer.lastHeard = Date.now();
			this.handle(peer, raw as ToMesh);
		};
		link.onClose = () => {
			this.pending.delete(peer);
			if (this.peers.get(peer.seat) === peer) {
				this.peers.delete(peer.seat);
				this.opts.onChange?.();
			}
		};
		link.send({ t: 'hi', seat: this.opts.seat, nonce: peer.mine } satisfies ToMesh);
	}

	/** What both ends sign: both seats and both nonces, lower seat first. */
	private note(peer: Peer): Uint8Array {
		const a = { seat: this.opts.seat, nonce: peer.mine };
		const b = { seat: peer.seat, nonce: peer.theirs ?? '' };
		const [lo, hi] = a.seat < b.seat ? [a, b] : [b, a];
		return new TextEncoder().encode(
			`mesh|${this.opts.roomId}|${lo.seat}:${lo.nonce}|${hi.seat}:${hi.nonce}`
		);
	}

	private handle(peer: Peer, msg: ToMesh) {
		if (typeof msg !== 'object' || msg === null) return;
		if (!peer.verified) return this.handshake(peer, msg);
		this.opts.onMessage(peer.seat, msg);
	}

	private handshake(peer: Peer, msg: ToMesh) {
		const engine = this.opts.engine();
		if (msg.t === 'hi' && peer.theirs === null) {
			const ok =
				Number.isInteger(msg.seat) &&
				msg.seat >= 0 &&
				msg.seat < this.opts.seats &&
				msg.seat !== this.opts.seat &&
				(peer.seat < 0 || peer.seat === msg.seat) &&
				typeof msg.nonce === 'string' &&
				msg.nonce.length <= 32;
			if (!ok || !engine) return peer.link.close();
			peer.seat = msg.seat;
			peer.theirs = msg.nonce;
			const sig = engine.signNote(this.note(peer));
			peer.link.send({ t: 'proof', sig: toBase64(sig) } satisfies ToMesh);
			return;
		}
		if (msg.t === 'proof' && peer.theirs !== null && engine) {
			const sig = isBase64(msg.sig) && msg.sig.length <= 100 ? fromBase64(msg.sig) : null;
			if (!sig || !engine.verifyNote(peer.seat, this.note(peer), sig)) return peer.link.close();
			peer.verified = true;
			this.pending.delete(peer);
			const old = this.peers.get(peer.seat);
			if (old && old !== peer) old.link.close();
			this.peers.set(peer.seat, peer);
			this.opts.onChange?.();
			return;
		}
		peer.link.close();
	}

	close() {
		this.closed = true;
		this.listener?.close();
		for (const p of [...this.peers.values(), ...this.pending]) p.link.close();
		this.peers.clear();
		this.pending.clear();
	}
}
