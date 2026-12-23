/** What just happened at a Hedgerow table, told one move at a time (docs/motion.md). Pure. */
import { outcomeCue, type Cue } from '#lib/audio/cue.js';
import type { Story } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/hedgerow.js';

export interface Teller {
	me: number;
	who: (seat: number) => string;
	root?: string;
}

/** What the table draws itself for a step. */
export type Scene =
	| { kind: 'reserve'; seat: number; lit: string | null }
	| { kind: 'score'; totals: readonly number[] };

/** The events `now` has that `was` had not seen (the view keeps the latest). */
export function eventsSince(was: PublicView | null, now: PublicView): Event[] {
	if (!was || now.eventCount <= was.eventCount) return [];
	return now.events.slice(-Math.min(now.events.length, now.eventCount - was.eventCount));
}

export function storyFor(_was: PublicView | null, _now: PublicView, _t: Teller): Story | null {
	return null;
}

export const endCue = (won: boolean): Cue => outcomeCue(won);
