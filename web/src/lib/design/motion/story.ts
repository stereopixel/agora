/**
 * What just happened at a table, told as a story (docs/motion.md): one ordered list of steps per
 * update, played one player at a time by the table's `Director`. Each step names who acts, says in
 * words what happened (the bar's caption), lights where it happens and plays its parts in order:
 * cause first (a shop lands), then what follows (its business grows), then the result (coins fly,
 * the card's tag counts up). Pure: a game builds stories from two views; `Director` plays them,
 * `MotionLayer` draws the parts.
 *
 * Anchors are CSS selectors (`[data-lot="4"]`, `[data-mat-seat="1"]`), measured again every frame
 * while a part plays, so motion stays on its lot when the board pans or zooms.
 */
import type { Cue } from '#lib/audio/cue.js';

/** Ms from the start of its step. */
type At = { at: number };

export type Part = At &
	(
		| /** Shows held keys (`Step.hold`): the board's real state arrives here. */
		  { kind: 'reveal'; keys: string[] }
		  /** An ink-ruled stamp on what just changed (a lot), in the seat's colour. */
		| { kind: 'stamp'; anchor: string; seat: number }
		/** Rings round several anchors at once, one after the other: a business that grew. */
		| { kind: 'ring'; anchors: string[]; seat: number }
		/** Paper confetti from an anchor: something completed. */
		| { kind: 'confetti'; anchor: string }
		/**
		 * A piece flying from one anchor to another: the real picture (`img`), or a symbol (`icon`, a
		 * 24-unit path) on a seat-coloured token. `card` draws it as a card. `from`/`to` are tried in
		 * order, the first on screen wins.
		 */
		| {
				kind: 'fly';
				from: string[];
				to: string[];
				seat: number;
				img?: string;
				icon?: string;
				card?: boolean;
				/** The card lies on its side (a train card is wider than it is tall). */
				wide?: boolean;
				/** `img` is a figure cut out of its background: it flies as itself, unframed. */
				bare?: boolean;
				/** How long it is in the air, landing included (900), and of that how long it hangs where it
				 * lifted off, face up, before it leaves (cards; about a third). */
				ms?: number;
				hang?: number;
				/** Its place in a fan of cards that lift off together, in card widths from the middle. */
				slot?: number;
		  }
		/**
		 * The seat's tag beside its score (the first of `anchor` on screen), replacing the one before.
		 * `why`, a word or two, says what for ("+4 road"). It never covers what is written on the card.
		 */
		| { kind: 'tag'; seat: number; anchor: string[]; text: string; why?: string }
		/**
		 * What a player got (or, negative, lost) so far: the things themselves with how many, hung by
		 * the first of `anchor` on screen. It replaces that player's one before and stays while
		 * the steps after it have receipts too, so everyone's can be compared.
		 */
		| { kind: 'receipt'; seat: number; anchor: string[]; who: string; items: ReceiptItem[] }
		/** Words (and a picture) pointing at a place on the board for `ms`: "Ada builds a city". */
		| { kind: 'callout'; anchor: string; seat: number; text: string; img?: string; ms: number }
		/** Something the game draws itself in board coordinates for `ms` (Quayside's payout plaque). */
		| { kind: 'board'; ms: number; data: unknown }
		/** Sounds. */
		| { kind: 'cue'; cues: Cue[] }
	);

export interface ReceiptItem {
	img: string;
	/** What it is, in a word ("ore"). */
	name: string;
	n: number;
	/**
	 * The thing itself at the table (your own card for it), which shows the change where it lands:
	 * nothing hangs by the player's card for it while that is on screen.
	 */
	on?: string;
}

export interface Step {
	/** Unique in its story; seeds anything varied (confetti), so a replay looks the same. */
	id: string;
	/** Who acts (their card and `focus` are lit, the rest dimmed); null: the table. */
	seat: number | null;
	/** The bar's caption: what happened, and its detail. */
	title: string;
	sub?: string;
	/** Anchors lit while the step plays, besides the seat's card. */
	focus: string[];
	/**
	 * Keys whose new state waits for a `reveal` part, with what to show until then (the game reads
	 * `Director.held`). Skip shows them all.
	 */
	hold?: Record<string, unknown>;
	parts: Part[];
	/** How long the step lasts at normal pace. */
	ms: number;
}

export interface Story {
	steps: Step[];
	/** One line for the whole update: what reduced motion shows instead. */
	summary: string;
	/**
	 * A change in a phase you can still act in (a trade between others while trading): it plays
	 * over the live view, so what you're doing stays live. Otherwise the story is a scene: the
	 * table shows its update until it ends (`Director.scene`).
	 */
	aside?: boolean;
	/** An aside about your own move: your next one finishes it at once. */
	own?: boolean;
}

/** Seats in story order: the players after you, clockwise, then you last. */
export function othersFirst(seats: number, me: number): number[] {
	const all = [...Array(seats).keys()];
	if (me < 0 || me >= seats) return all;
	return [...all.slice(me + 1), ...all.slice(0, me), me];
}

/** Every key a story holds back until its step reveals it. */
export function heldBy(steps: Step[]): Map<string, unknown> {
	const held = new Map<string, unknown>();
	for (const s of steps)
		for (const [k, v] of Object.entries(s.hold ?? {})) if (!held.has(k)) held.set(k, v);
	return held;
}

/** A small seeded random source (a step's `id`), so a replay draws the same. */
export function seeded(id: string): () => number {
	let h = 2166136261;
	for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
	let s = h >>> 0;
	return () => {
		s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
		return s / 4294967296;
	};
}
