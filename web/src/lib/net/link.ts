/**
 * Transport-agnostic links between peers. The session layer only uses {@link Network}, so the
 * same code runs over PeerJS in browsers and over {@link MemoryNetwork} in tests.
 */

/** One reliable, ordered, bidirectional channel carrying JSON values. */
export interface Link {
	send(msg: unknown): void;
	/** Set by the owner; called for every message received. */
	onMessage: (msg: unknown) => void;
	/** Called once when the link closes, from either side. */
	onClose: (reason: string) => void;
	close(): void;
	readonly open: boolean;
}

export type NetErrorKind = 'taken' | 'unavailable' | 'signaling' | 'timeout' | 'other';

export class NetError extends Error {
	constructor(
		public kind: NetErrorKind,
		message: string,
		public trace: string[] = []
	) {
		super(message);
	}
}

/** A registered address that accepts incoming links. */
export interface Listener {
	readonly id: string;
	onLink: (link: Link) => void;
	close(): void;
}

export interface Network {
	/** Registers `id`; throws NetError 'taken' if someone else holds it. */
	listen(id: string): Promise<Listener>;
	/** Opens a link to `id`; throws NetError 'unavailable' if nobody holds it. */
	connect(id: string, timeoutMs?: number): Promise<Link>;
}

// ---------------------------------------------------------------- framing

/**
 * Largest single frame a data channel carries: PeerJS JSON channels refuse 16,300 bytes and up
 * (and drop the message with only an error event). A shuffle of a big deck is larger, so links
 * split big messages into ordered pieces and join them on the other side.
 */
export const MAX_FRAME_BYTES = 16_000;
/** Characters per piece: at most 12 KB as UTF-8, whatever the characters. */
const PIECE_CHARS = 4_000;
/** Largest message joined from pieces (the protocol's own caps are far below this). */
const MAX_JOINED_CHARS = 8 * 1024 * 1024;

interface Piece {
	__piece: { i: number; n: number; d: string };
}

const utf8 = new TextEncoder();

/** A message as the frames to send, in order: itself if it fits, else pieces of its JSON. */
export function frame(msg: unknown): unknown[] {
	const json = JSON.stringify(msg);
	if (json.length * 3 < MAX_FRAME_BYTES || utf8.encode(json).length < MAX_FRAME_BYTES) return [msg];
	const n = Math.ceil(json.length / PIECE_CHARS);
	return Array.from({ length: n }, (_, i): Piece => ({
		__piece: { i, n, d: json.slice(i * PIECE_CHARS, (i + 1) * PIECE_CHARS) }
	}));
}

/** Joins pieces back into messages. Links are ordered, so pieces arrive one message at a time. */
export class Joiner {
	private parts: string[] = [];
	private size = 0;

	/** The message, once complete; undefined while pieces are still coming (or on garbage). */
	take(frame: unknown): unknown {
		const p = (frame as Partial<Piece> | null)?.__piece;
		if (!p) return frame;
		const ok =
			Number.isInteger(p.n) &&
			Number.isInteger(p.i) &&
			p.n > 1 &&
			p.i === this.parts.length &&
			p.i < p.n &&
			typeof p.d === 'string' &&
			p.d.length <= PIECE_CHARS &&
			this.size + p.d.length <= MAX_JOINED_CHARS;
		if (!ok) {
			this.parts = [];
			this.size = 0;
			return undefined;
		}
		this.parts.push(p.d);
		this.size += p.d.length;
		if (this.parts.length < p.n) return undefined;
		const json = this.parts.join('');
		this.parts = [];
		this.size = 0;
		try {
			return JSON.parse(json) as unknown;
		} catch {
			return undefined;
		}
	}
}

// ---------------------------------------------------------------- in memory (tests)

class MemoryLink implements Link {
	other?: MemoryLink;
	open = true;
	onMessage: (msg: unknown) => void = () => {};
	onClose: (reason: string) => void = () => {};

	constructor(private net: MemoryNetwork) {}

	private joiner = new Joiner();

	send(msg: unknown) {
		if (!this.open) return;
		const to = this.other;
		for (const f of frame(msg)) {
			// Structured clone, like a real channel: nothing shared between peers. And the same
			// frame limit as a real one, so nothing too big slips past the tests.
			const json = JSON.stringify(f);
			if (utf8.encode(json).length >= MAX_FRAME_BYTES)
				throw new Error(`a ${json.length}-character frame is too big for a data channel`);
			const copy = JSON.parse(json) as unknown;
			this.net.schedule(() => {
				if (!to?.open) return;
				const m = to.joiner.take(copy);
				if (m !== undefined) to.onMessage(m);
			});
		}
	}

	close(reason = 'closed') {
		if (!this.open) return;
		this.open = false;
		this.net.schedule(() => this.onClose(reason));
		const o = this.other;
		if (o?.open) {
			o.open = false;
			this.net.schedule(() => o.onClose('the other side closed the link'));
		}
	}
}

/** A whole network in one process, with ways to cut peers off. */
export class MemoryNetwork implements Network {
	private listeners = new Map<string, Listener>();
	private links = new Map<string, Set<MemoryLink>>();

	schedule(fn: () => void) {
		setTimeout(fn, 0);
	}

	async listen(id: string): Promise<Listener> {
		await Promise.resolve();
		if (this.listeners.has(id)) throw new NetError('taken', `${id} is taken`);
		const listener: Listener = {
			id,
			onLink: () => {},
			close: () => {
				if (this.listeners.get(id) === listener) this.listeners.delete(id);
				for (const l of this.links.get(id) ?? []) l.close('host left');
				this.links.delete(id);
			}
		};
		this.listeners.set(id, listener);
		return listener;
	}

	async connect(id: string): Promise<Link> {
		await Promise.resolve();
		const listener = this.listeners.get(id);
		if (!listener) throw new NetError('unavailable', `nobody is at ${id}`);
		const a = new MemoryLink(this);
		const b = new MemoryLink(this);
		a.other = b;
		b.other = a;
		const set = this.links.get(id) ?? new Set();
		set.add(b);
		this.links.set(id, set);
		this.schedule(() => listener.onLink(b));
		return a;
	}

	/** Simulates the browser holding `id` vanishing: its listener and every link drop. */
	kill(id: string) {
		this.listeners.get(id)?.close();
	}

	/** Lists registered ids (for test assertions). */
	ids(): string[] {
		return [...this.listeners.keys()];
	}
}

/** Two linked ends in the same page (the host's own player, local bots). */
export function loopback(): [Link, Link] {
	const net = new MemoryNetwork();
	const a = new MemoryLink(net);
	const b = new MemoryLink(net);
	a.other = b;
	b.other = a;
	net.schedule = (fn) => queueMicrotask(fn);
	return [a, b];
}
