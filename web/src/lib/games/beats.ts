/**
 * What just happened, one beat at a time: the queue every table's "what just happened" runs on.
 * A game turns each new view into beats (its own types and words) and says how to show one
 * (`play`, which returns how long it stays); this plays them in order, long enough to read,
 * faster when they pile up and skipping to the last few when far behind, and never holds the
 * game up (nothing here waits for a player).
 *
 * The first view only sets where "new" starts (a reload doesn't replay the game).
 */

/** What a view must carry: a count of events so far, and the latest of them (oldest first). */
export interface Eventful<E> {
	seq: number;
	events: E[];
}

/** The new events in `pub` since `seen` (an event count), oldest first. */
export function since<E>(pub: Eventful<E>, seen: number): E[] {
	const n = Math.min(pub.seq - seen, pub.events.length);
	return n > 0 ? pub.events.slice(-n) : [];
}

/** Timers a test can drive. */
export interface Clock {
	set: (f: () => void, ms: number) => unknown;
	clear: (t: unknown) => void;
}
export const realClock: Clock = {
	set: (f, ms) => setTimeout(f, ms),
	clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>)
};

/** More beats than this waiting: play faster. Far more: skip to the last few. */
export const BEHIND = 3;
export const FAR_BEHIND = 8;

/**
 * When pixel effects play with what happened (docs/fx.md), the same at every table: a beat's own
 * effects only at full speed (a hurried beat goes without, and sounds its own way), and effects
 * that come with events only when no more than `FX_BACKLOG` arrive at once (not on a catch-up).
 */
export const FX_BACKLOG = 12;
export const beatFx = (speed: number) => speed >= 1;
export const eventsFx = (fresh: number) => fresh <= FX_BACKLOG;

export interface BeatOptions<B> {
	/** Shows one beat (`speed` 1, or 0.5 while catching up); returns how long it stays, in ms. */
	play: (beat: B, speed: number) => number;
	/** A pause between beats, scaled by speed. */
	gap?: number;
	clock?: Clock;
	/**
	 * A beat that has to wait before it can play (for something a player will see in a moment):
	 * for how long at most, and what to do if that runs out. Null: play it now.
	 */
	gate?: (beat: B) => { ms: number; expire: () => void } | null;
	/** Beats dropped unplayed to catch up, oldest first (for a table that keeps a record). */
	skipped?: (beats: B[]) => void;
	/** Beats that are never skipped or hurried, however many wait (an end-of-game count). */
	paced?: (beat: B) => boolean;
}

export class BeatQueue<B> {
	#seen = -1;
	#queue: B[] = [];
	#busy = false;
	#timers = new Set<unknown>();
	#hold: unknown = null;
	readonly #clock: Clock;
	readonly #opts: BeatOptions<B>;

	constructor(opts: BeatOptions<B>) {
		this.#opts = opts;
		this.#clock = opts.clock ?? realClock;
	}

	/**
	 * The new events in `pub`. `reset` is true for the first view, or when the game went back
	 * (a new one): nothing is new then, and the caller drops what it remembers.
	 */
	take<E>(pub: Eventful<E>): { reset: boolean; fresh: E[] } {
		if (this.#seen < 0 || pub.seq < this.#seen) {
			this.#seen = pub.seq;
			return { reset: true, fresh: [] };
		}
		const fresh = since(pub, this.#seen);
		this.#seen = pub.seq;
		return { reset: false, fresh };
	}

	/** Adds beats to play after the ones waiting. */
	push(beats: B[]) {
		if (!beats.length) return;
		this.#queue.push(...beats);
		if (this.#queue.length > FAR_BEHIND) {
			const old = this.#queue.splice(0, this.#queue.length - BEHIND);
			const kept = old.filter((b) => this.#opts.paced?.(b));
			const missed = old.filter((b) => !this.#opts.paced?.(b));
			this.#queue.unshift(...kept);
			if (missed.length) this.#opts.skipped?.(missed);
		}
		if (!this.#busy) this.next();
	}

	/** Runs `f` after `ms`; the timer goes with `stop()`. */
	after(ms: number, f: () => void) {
		const t = this.#clock.set(() => {
			this.#timers.delete(t);
			f();
		}, ms);
		this.#timers.add(t);
		return t;
	}

	/** Beats still waiting to be played (tests). */
	get waiting() {
		return this.#queue.length;
	}

	/** Ends a wait on a gated beat early (what it was waiting for has arrived). */
	release() {
		if (this.#hold === null) return;
		this.#clock.clear(this.#hold);
		this.#timers.delete(this.#hold);
		this.#hold = null;
		this.next();
	}

	/** Stops everything (the table is going away). */
	stop() {
		for (const t of this.#timers) this.#clock.clear(t);
		this.#timers.clear();
		this.#queue = [];
		this.#busy = false;
		this.#hold = null;
	}

	next() {
		if (this.#hold !== null) return;
		const first = this.#queue[0];
		const gate = first === undefined ? null : this.#opts.gate?.(first);
		if (gate) {
			this.#busy = true;
			this.#hold = this.after(gate.ms, () => {
				this.#hold = null;
				gate.expire();
				this.next();
			});
			return;
		}
		const beat = this.#queue.shift();
		if (beat === undefined) return void (this.#busy = false);
		this.#busy = true;
		const speed = this.#queue.length >= BEHIND && !this.#opts.paced?.(beat) ? 0.5 : 1;
		const ms = this.#opts.play(beat, speed);
		this.after(ms + (this.#opts.gap ?? 0) * speed, () => this.next());
	}
}
