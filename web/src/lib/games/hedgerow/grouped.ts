/** The events of an update as the things to tell: what each power did, and whose it was. Pure. */
import type { Event, PublicView } from '#lib/engine/hedgerow.js';

export type Power = Event & { type: 'power' };
/** One thing to tell; `seats` when several players got the same at once. */
export interface Told {
	e: Event;
	seats: number[];
	by: Power | null;
	/** The first thing its power does: the bird is heard. */
	first: boolean;
	/** Its first event and its last, among the update's. */
	from: number;
	till: number;
}

/** These end whatever power was at work. */
const FRESH: Event['type'][] = ['used', 'played', 'planned', 'surveyed', 'round'];

/** The power still at work when `was` was seen: it had stopped to ask its owner something. */
export function pending(was: PublicView): Power | null {
	const last = was.events.findLast((e) => e.type === 'power' || FRESH.includes(e.type));
	return last?.type === 'power' ? last : null;
}

/** Whose power each event is, and one entry for what everyone got from the same power. `asking`: the
 * last one stops here for an answer, so what it does is told when that comes. */
export function grouped(events: Event[], pending: Power | null, asking: boolean): Told[] {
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
			if (same) {
				last.till = i;
				return last.seats.push(e.seat);
			}
		}
		const first = !!by && last?.by !== by;
		out.push({ e, seats: 'seat' in e ? [e.seat] : [], by, first, from: i, till: i });
	});
	return out;
}
