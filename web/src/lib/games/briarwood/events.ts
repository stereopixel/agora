/**
 * The engine's event list, made ready to be told (`story.ts`): what is new, causes before their
 * effects, which are told together, and which are your own small moves. Pure.
 */
import type { Event, PublicView } from '#lib/engine/briarwood.js';

/** The events between two views; the view keeps only the latest, so a long gap tells those. */
export const freshEvents = (was: PublicView, now: PublicView): Event[] =>
	now.events.slice(Math.max(0, now.events.length - Math.max(0, now.logged - was.logged)));

/** Who did it. */
export const seatOf = (e: Event): number | null =>
	'seat' in e ? e.seat : e.type === 'battle' ? e.attacker : e.type === 'robbed' ? e.thief : null;

/**
 * The same events with every cause before its effect: the engine logs a few points before the event
 * they are for, and what a battle's losses set off (a faction turning hostile, a minister going
 * home) between them.
 */
export function causal(events: Event[]): Event[] {
	const out = [...events];
	const pays = (e: Event | undefined, seat: number) =>
		(e?.type === 'enlisted' && e.seat === seat) ||
		(e?.type === 'aided' && e.target === seat) ||
		(e?.type === 'robbed' && e.victim === seat);
	for (let i = 0; i + 1 < out.length; i++) {
		const e = out[i];
		if (e.type === 'scored' && pays(out[i + 1], e.seat)) {
			[out[i], out[i + 1]] = [out[i + 1], out[i]];
			i++;
		}
	}
	const falls = (e: Event) => /^(removed|damaged|scored|regard|failed)$/.test(e.type);
	const later = (e: Event) => e.type === 'regard' || e.type === 'failed';
	for (let i = 0; i < out.length; i++) {
		let n = 0;
		while (i + n < out.length && falls(out[i + n])) n++;
		const run = out.slice(i, i + n);
		if (n > 1 && run.some((e) => e.type === 'removed' || e.type === 'damaged'))
			out.splice(i, n, ...run.filter((e) => !later(e)), ...run.filter(later));
		i += n;
	}
	return out;
}

/** Events that need no step of their own: their cause's step says them. */
export const alike = (a: Event, b: Event) =>
	(a.type === 'placed' &&
		b.type === 'placed' &&
		a.seat === b.seat &&
		a.building === b.building &&
		a.token === b.token) ||
	(a.type === 'supporter' && b.type === 'supporter' && a.seat === b.seat);

/** Moves you make that only need a flash where they land: they never take your buttons away. */
export const SMALL = new Set<Event['type']>([
	'moved',
	'placed',
	'crafted',
	'scored',
	'drew',
	'supporter',
	'captain',
	'wandered',
	'aided',
	'edict',
	'revealed',
	'bought',
	'swayed',
	'took',
	'explored',
	'quest',
	'regard',
	'priced',
	'turn'
]);
