/**
 * What just happened at a Hedgerow table, told one thing at a time (docs/motion.md): a bird lands in
 * its reserve, dice and cards go to whoever took them, eggs drop into nests, a power names its bird
 * and lights it. Another player's turn is told on their own reserve. At the end every score is
 * counted along the birds that earned it (`closing.ts`). Pure.
 */
import { outcomeCue, type Cue } from '#lib/audio/cue.js';
import type { Story } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/hedgerow.js';
import { closing } from './closing.js';
import { tell, type Power, type Teller, type Told } from './tell.js';

export type { Scene, Teller } from './tell.js';

/** The events `now` has that `was` had not seen (the view keeps the latest). */
export function eventsSince(was: PublicView | null, now: PublicView): Event[] {
	if (!was || now.eventCount <= was.eventCount) return [];
	return now.events.slice(-Math.min(now.events.length, now.eventCount - was.eventCount));
}

/** These end whatever power was at work. */
const FRESH: Event['type'][] = ['used', 'played', 'planned', 'surveyed', 'round'];

/** The power still at work when `was` was seen: it had stopped to ask its owner something. */
function pending(was: PublicView): Power | null {
	const last = was.events.findLast((e) => e.type === 'power' || FRESH.includes(e.type));
	return last?.type === 'power' ? last : null;
}

/** Whose power each event is, and one entry for what everyone got from the same power. `asking`: the
 * last one stops here for an answer, so what it does is told when that comes. */
function grouped(events: Event[], pending: Power | null, asking: boolean): Told[] {
	const out: Told[] = [];
	let by = pending;
	events.forEach((e, i) => {
		if (e.type === 'power') {
			by = e;
			const next = events[i + 1];
			// it does something: that step says whose power it is
			if (!next && asking) return;
			if (next && 'seat' in next && !['power', 'played', 'used'].includes(next.type)) return;
		} else if (FRESH.includes(e.type)) by = null;
		const last = out.at(-1);
		if (last && by && last.by === by && !last.seats.includes('seat' in e ? e.seat : -1)) {
			const same =
				(e.type === 'gained' &&
					last.e.type === 'gained' &&
					!e.spot &&
					!last.e.spot &&
					e.food === last.e.food &&
					e.count === last.e.count) ||
				(e.type === 'drewDeck' && last.e.type === 'drewDeck' && e.count === last.e.count);
			if (same) return last.seats.push(e.seat);
		}
		const first = !!by && last?.by !== by;
		out.push({ e, seats: 'seat' in e ? [e.seat] : [], by, first });
	});
	return out;
}

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.eventCount < was.eventCount) return null;
	const events = eventsSince(was, now);
	const steps = grouped(events, pending(was), now.ask !== null).flatMap((told, i) => {
		const step = tell(told, now, t);
		return step ? [{ id: `${was.eventCount + i}`, ...step }] : [];
	});
	const ends = !was.finals.length && now.finals.length > 0;
	if (ends) steps.push(...closing(now, t));
	if (!steps.length) return null;
	const own = !ends && events.every((e) => 'seat' in e && e.seat === t.me);
	return { steps, summary: steps.map((s) => `${s.title}.`).join(' '), aside: own, own };
}

export const endCue = (won: boolean): Cue => outcomeCue(won);
