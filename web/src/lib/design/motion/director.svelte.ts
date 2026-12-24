/**
 * Plays a table's stories (`story.ts`, docs/motion.md): one step at a time, each step's parts at
 * their times, and the bar's caption and focus with them. One per table; the table hands it each
 * update's story and reads what to draw:
 *
 * - `step` (with `index` of `total`): the caption, and who and what is lit;
 * - `held`: keys whose new state waits for their step (the board shows the old value meanwhile);
 * - `landed`: keys just revealed, for a moment (the board's drop-in);
 * - `live`: the parts drawing now (`MotionLayer`); `tags`: each seat's tag over its score;
 * - `boardPart`: what the game draws itself in board coordinates.
 *
 * The table shows what the story has reached; the wire never waits. Each story comes with the
 * update it tells (`at`): while it plays, `scene` is that update and the table draws from it, not
 * from the latest view, so the next scene (a new hand, the next prompt, the results) waits its
 * turn and nothing plays over anything else. An `aside` (a change in a phase you can still act
 * in, like a trade between others) plays over the live view instead. When nothing is left to
 * tell, `scene` is null: draw the latest view. `whenShown` holds what belongs to the latest view
 * (a chime, a fanfare) until then.
 *
 * A story that arrives while one plays waits its turn, and both play faster; far behind, all but
 * the newest are dropped. Skip shows the latest view at once. Without motion (reduced motion, or
 * motion off) nothing moves: the latest view shows and `note` says it in a line.
 */
import type { Cue } from '#lib/audio/cue.js';
import { heldBy, type Part, type Step, type Story } from './story.js';

/** Timers a test can drive. */
export interface Clock {
	set: (f: () => void, ms: number) => unknown;
	clear: (t: unknown) => void;
}
const realClock: Clock = {
	set: (f, ms) => setTimeout(f, ms),
	clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>)
};

/** How long each drawn part lasts at normal pace (ms). */
const PART_MS = { stamp: 1100, ring: 1500, confetti: 2600, fly: 950 } as const;
/** How long a revealed key counts as just landed (the board's drop-in). */
const LANDED_MS = 900;
/** How long the one-line note shows without motion. */
const NOTE_MS = 4500;
/** How long the tags stay once a story ends. */
const TAGS_MS = 2200;
/** And what everyone got: gone before it is in the way of the next move. */
const RECEIPTS_MS = 500;

export type DrawnPart = Extract<Part, { kind: 'stamp' | 'ring' | 'confetti' | 'fly' | 'callout' }>;
export type Receipt = Extract<Part, { kind: 'receipt' }>;
export interface Live {
	id: number;
	/** The step it belongs to (seeds confetti). */
	step: string;
	part: DrawnPart;
}
export interface Tag {
	id: number;
	text: string;
	why?: string;
	anchor: string[];
}

export interface DirectorOptions {
	/** Whether things may move (reduced motion and the motion setting). */
	motion: () => boolean;
	/** The player's own base pace (1 when not given); 2× and catching up multiply it. */
	speed?: () => number;
	/** Plays a step's sounds. */
	cue?: (cues: Cue[]) => unknown;
	clock?: Clock;
}

/** More stories than this waiting: drop all but the newest. */
export const FAR_BEHIND = 3;

interface Queued<S> {
	story: Story;
	at: S | null;
}

export class Director<S = unknown> {
	step = $state.raw<Step | null>(null);
	index = $state(0);
	total = $state(0);
	/** Twice the pace, by the player's choice (kept for the table's life). */
	fast = $state(false);
	held = $state.raw<ReadonlyMap<string, unknown>>(new Map());
	landed = $state.raw<readonly string[]>([]);
	live = $state.raw<readonly Live[]>([]);
	tags = $state.raw<Readonly<Record<number, Tag>>>({});
	/** What each player got in this story, by seat. */
	receipts = $state.raw<Readonly<Record<number, Receipt>>>({});
	boardPart = $state.raw<{ id: number; data: unknown } | null>(null);
	/** The update in one line, shown instead of motion. */
	note = $state<string | null>(null);
	/** The current pace: the player's own (`speed`), doubled by 2× and again when catching up. */
	pace = $state(1);
	/** The last story played, for Replay. */
	last = $state.raw<Story | null>(null);
	/** The update the story playing tells, to draw instead of the latest view; null: the latest. */
	scene = $state.raw<S | null>(null);

	#queue: Queued<S>[] = [];
	#current: Queued<S> | null = null;
	#waiting: (() => void)[] = [];
	#steps: Step[] = [];
	#timers = new Set<unknown>();
	#seq = 0;
	readonly #o: DirectorOptions;
	readonly #clock: Clock;

	constructor(o: DirectorOptions) {
		this.#o = o;
		this.#clock = o.clock ?? realClock;
	}

	/** A story is playing (or waiting to). */
	get playing(): boolean {
		return this.step !== null || this.#queue.length > 0;
	}

	/**
	 * Plays `story` after any playing now. `at` is the update it tells: the table shows it while
	 * the story plays (unless the story is an aside).
	 */
	play(story: Story | null, at: S | null = null) {
		if (!story?.steps.length) return;
		this.last = story;
		if (!this.#o.motion()) {
			this.#clearAll();
			this.note = story.summary;
			this.#after(NOTE_MS, () => (this.note = null));
			this.#caughtUp();
			return;
		}
		this.note = null;
		// your next small move while the last one still lands: that one is finished at once, so the
		// table never leaves the latest view (and your turn's buttons) for moves of your own
		const over = story.own && this.#current?.story.aside && !this.#queue.length;
		this.#queue.push({ story, at });
		if (over) this.#halt();
		if (over || this.step === null) return this.#nextStory();
		if (at === null) {
			// no update of its own: the latest view shows meanwhile, so hold its keys from now
			const held = new Map(this.held);
			for (const [k, v] of heldBy(story.steps)) if (!held.has(k)) held.set(k, v);
			this.held = held;
		}
		// an aside playing over the live view: the live view now belongs to the story after it
		if (this.scene === null && this.#current) this.scene = this.#current.at;
		if (this.#queue.length > FAR_BEHIND) {
			const newest = this.#queue.at(-1)!;
			this.#halt();
			this.#queue = [newest];
			this.#nextStory();
		}
	}

	/** Runs `f` once the table shows the latest view (now, if it does). */
	whenShown(f: () => void) {
		if (this.scene === null) f();
		else this.#waiting.push(f);
	}

	/** Plays the last story again (the board shows the old state for its steps meanwhile). */
	replay() {
		const s = this.last;
		if (!s) return;
		this.skip();
		this.play(s);
	}

	/** Shows the latest view at once. */
	skip() {
		this.#clearAll();
		this.note = null;
		this.#caughtUp();
	}

	toggleFast() {
		this.fast = !this.fast;
		this.pace = this.#paceNow();
	}

	/** The table is going away. */
	stop() {
		this.#clearAll();
	}

	// ---- playing ---------------------------------------------------------------------------------

	#paceNow(): number {
		return (this.#o.speed?.() ?? 1) * (this.fast ? 2 : 1) * (this.#queue.length > 0 ? 2 : 1);
	}

	#nextStory() {
		const next = this.#queue.shift();
		this.#current = next ?? null;
		if (!next) {
			this.step = null;
			this.boardPart = null;
			// what no step revealed was waiting for the story's end
			this.#steps = [];
			this.held = this.#heldNow();
			this.#after(RECEIPTS_MS, () => {
				if (this.step === null) this.receipts = {};
			});
			this.#after(TAGS_MS, () => {
				if (this.step === null) this.#untag();
			});
			this.#caughtUp();
			return;
		}
		const { story, at } = next;
		// an aside with nothing after it plays over the live view; anything else shows its update
		this.scene = story.aside && !this.#queue.length ? null : at;
		// what its steps will show waits for them (Skip shows it all)
		this.#steps = story.steps;
		this.held = this.#heldNow();
		this.landed = [];
		this.#steps = story.steps;
		this.total = story.steps.length;
		this.#untag();
		this.#playStep(0);
	}

	#playStep(i: number) {
		const step = this.#steps[i];
		if (!step) return this.#nextStory();
		this.pace = this.#paceNow();
		this.index = i;
		this.step = step;
		const pace = this.pace;
		// receipts stay to be compared while players are paid in turn, and go once something else happens
		if (!step.parts.some((p) => p.kind === 'receipt')) this.receipts = {};
		for (const part of step.parts) {
			if (part.at <= 0) this.#run(step, part, pace);
			else this.#after(part.at / pace, () => this.#run(step, part, pace));
		}
		this.#after(step.ms / pace, () => this.#playStep(i + 1));
	}

	#run(step: Step, part: Part, pace: number) {
		switch (part.kind) {
			case 'reveal':
				return this.#reveal(part.keys);
			case 'cue':
				return this.#o.cue?.(part.cues);
			case 'tag': {
				const id = ++this.#seq;
				this.tags = {
					...this.tags,
					[part.seat]: { id, text: part.text, why: part.why, anchor: part.anchor }
				};
				return;
			}
			case 'receipt':
				this.receipts = { ...this.receipts, [part.seat]: part };
				return;
			case 'board': {
				const id = ++this.#seq;
				this.boardPart = { id, data: part.data };
				this.#after(part.ms / pace, () => {
					if (this.boardPart?.id === id) this.boardPart = null;
				});
				return;
			}
			default: {
				const id = ++this.#seq;
				this.live = [...this.live, { id, step: step.id, part }];
				const ms =
					part.kind === 'ring'
						? PART_MS.ring + part.anchors.length * 110
						: part.kind === 'callout'
							? part.ms
							: part.kind === 'fly'
								? (part.ms ?? PART_MS.fly)
								: PART_MS[part.kind];
				this.#after(ms / pace, () => (this.live = this.live.filter((l) => l.id !== id)));
			}
		}
	}

	#untag() {
		this.tags = {};
		this.receipts = {};
	}

	#reveal(keys: string[]) {
		if (!keys.length) return;
		const held = new Map(this.held);
		for (const k of keys) held.delete(k);
		this.held = held;
		this.landed = [...this.landed, ...keys];
		this.#after(LANDED_MS, () => (this.landed = this.landed.filter((k) => !keys.includes(k))));
	}

	#after(ms: number, f: () => void): unknown {
		const t = this.#clock.set(() => {
			this.#timers.delete(t);
			f();
		}, ms);
		this.#timers.add(t);
		return t;
	}

	/**
	 * What is held back now: the playing story's keys, and those of stories waiting with no update
	 * of their own (the table draws the latest view meanwhile, so it must not show them early).
	 */
	#heldNow(): Map<string, unknown> {
		const held = heldBy(this.#steps);
		for (const q of this.#queue)
			if (q.at === null)
				for (const [k, v] of heldBy(q.story.steps)) if (!held.has(k)) held.set(k, v);
		return held;
	}

	/** The table shows the latest view again: run what waited for it. */
	#caughtUp() {
		this.scene = null;
		const waiting = this.#waiting;
		this.#waiting = [];
		for (const f of waiting) f();
	}

	/** Stops the story playing (its timers and parts), keeping the queue. */
	#halt() {
		for (const t of this.#timers) this.#clock.clear(t);
		this.#timers.clear();
		this.live = [];
		this.boardPart = null;
	}

	#clearAll() {
		this.#current = null;
		for (const t of this.#timers) this.#clock.clear(t);
		this.#timers.clear();
		this.#queue = [];
		this.#steps = [];
		this.step = null;
		this.index = 0;
		this.total = 0;
		this.held = new Map();
		this.landed = [];
		this.live = [];
		this.#untag();
		this.boardPart = null;
		this.scene = null;
		this.pace = this.#paceNow();
	}
}
