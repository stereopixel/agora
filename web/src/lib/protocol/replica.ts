/**
 * One seat's copy of the table: its engine, the log it has applied and the messages it sent
 * that the host hasn't logged yet. Persists everything a reload needs.
 */
import type { Engine, Receipt, Snapshot } from '#lib/engine/index.js';
import { frame, sameBytes, toBase64, unframe } from './bytes.js';
import type { Proposal } from './messages.js';
import type { SeatStore } from './store.js';

/** A message's signature (its last 64 bytes) identifies it. */
export function messageKey(msg: Uint8Array): string {
	return toBase64(msg.subarray(Math.max(0, msg.length - 64)));
}

/** How many refused messages a replica remembers for diagnostics. */
const MAX_INCIDENTS = 100;

export class Replica {
	readonly log: Uint8Array[] = [];
	outbox: Uint8Array[] = [];
	/** The last proposal stored for a host: perhaps the log's next entries, perhaps never. */
	held: Proposal | null = null;
	private keys = new Set<string>();
	/** The engine's snapshot is rebuilt only after something changed. */
	private cached: Snapshot | null = null;
	/** The first non-accepted receipts, by log index, for diagnostics (at most {@link MAX_INCIDENTS}). */
	readonly incidents: { index: number; receipt: Receipt }[] = [];

	constructor(
		readonly engine: Engine,
		private store: SeatStore | null,
		private code: string
	) {}

	/**
	 * Rebuilds a seat from its stored log and outbox. Returns the replica and the outbox
	 * messages to resend.
	 */
	static resume(
		engine: Engine,
		store: SeatStore | null,
		code: string,
		log: Uint8Array[],
		outbox: Uint8Array[],
		held: Proposal | null = null
	): Replica {
		const r = new Replica(engine, null, code);
		for (const entry of log) r.ingest(r.log.length, entry);
		const pending = outbox.filter((m) => !r.keys.has(messageKey(m)));
		const taken = engine.restoreOutbox(frame(pending));
		r.outbox = pending.slice(0, taken);
		r.store = store;
		r.held = held;
		void store?.setOutbox(code, r.outbox);
		return r;
	}

	get length(): number {
		return this.log.length;
	}

	has(msg: Uint8Array): boolean {
		return this.keys.has(messageKey(msg));
	}

	/** Applies log entry `index`. 'have' if already applied, 'gap' if entries are missing. */
	ingest(index: number, entry: Uint8Array): Receipt | 'have' | 'gap' {
		if (index < this.log.length) return 'have';
		if (index > this.log.length) return 'gap';
		const receipt = this.engine.receive(entry);
		this.cached = null;
		if (receipt.status !== 'accepted' && this.incidents.length < MAX_INCIDENTS)
			this.incidents.push({ index, receipt });
		this.log.push(entry);
		this.keys.add(messageKey(entry));
		void this.store?.append(this.code, index, entry);
		const before = this.outbox.length;
		this.outbox = this.outbox.filter((m) => !sameBytes(m, entry));
		if (this.outbox.length !== before) void this.store?.setOutbox(this.code, this.outbox);
		return receipt;
	}

	/** Stores a proposal without applying it; resolves once it would survive a reload. */
	async hold(p: Proposal): Promise<void> {
		this.held = p;
		// A browser that can't save (private mode) still votes: only its own reload loses it.
		await this.store?.setPending(this.code, p).catch(() => {});
	}

	/** Messages the seat owes now; they join the outbox (persisted before this resolves). */
	async drain(): Promise<Uint8Array[]> {
		const fresh = unframe(this.engine.poll());
		if (fresh.length) this.cached = null;
		if (fresh.length) await this.queue(fresh);
		return fresh;
	}

	/** Signs an action; throws RuleError. */
	async act(action: unknown): Promise<Uint8Array> {
		const msg = this.engine.act(action);
		this.cached = null;
		await this.queue([msg]);
		return msg;
	}

	/** Quits: the game ends for everyone and this seat forfeits. */
	async abort(reason: string): Promise<Uint8Array> {
		const msg = this.engine.abort(reason);
		await this.queue([msg]);
		return msg;
	}

	/** Votes that `seats` hold up the table; throws RuleError if they don't. */
	async stall(seats: number[]): Promise<Uint8Array> {
		const msg = this.engine.stall(seats);
		this.cached = null;
		await this.queue([msg]);
		return msg;
	}

	/** Votes to remove `seat`'s player; throws RuleError if the table can't vote on it. */
	async kick(seat: number): Promise<Uint8Array> {
		const msg = this.engine.kick(seat);
		this.cached = null;
		await this.queue([msg]);
		return msg;
	}

	/** Null if the host may log `msg` next, else why not. */
	check(msg: Uint8Array): string | null {
		return this.engine.check(msg);
	}

	/** The digest after appending `entries`, without applying them. */
	digestWith(entries: Uint8Array[]): string {
		return this.engine.digestWith(frame(entries));
	}

	/** Leaves, publishing this seat's secret so a bot can play it on. */
	async handover(): Promise<Uint8Array> {
		const msg = this.engine.handover();
		await this.queue([msg]);
		return msg;
	}

	snapshot(): Snapshot {
		this.cached ??= this.engine.snapshot();
		return this.cached;
	}

	private async queue(msgs: Uint8Array[]) {
		this.outbox.push(...msgs);
		await this.store?.setOutbox(this.code, this.outbox);
	}

	digestAt(len: number): string | null {
		return this.engine.digestAt(len);
	}
}
