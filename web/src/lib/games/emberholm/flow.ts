/**
 * What an event moves, and between whom: goods and cards leaving a hex, the bank or a player and
 * reaching another. The one place that reads this out of the events, so the story (`story.ts`)
 * and the updates you keep (`news.ts`) always agree. Pure, and as secret as the events: a card
 * nobody else saw stays `hidden`, unless `named` says what your own hand shows it was.
 */
import type { Track } from '#lib/engine/ashfleet.js';
import { GOODS, type Counts, type Event } from '#lib/engine/emberholm.js';

/** A card that isn't a good, or one the table can't see. */
export type CardKind = 'dev' | 'hidden' | 'shield' | Track;
/** Some of one thing: a good or a card (`n` may be negative: given away). */
export type Part = { n: number; good: number } | { n: number; card: CardKind };

export interface Transfer {
	/** A seat, or null for the bank. */
	from: number | null;
	to: number | null;
	/** The hex that paid (production). */
	hex?: number;
	parts: Part[];
}

export const goodsParts = (c: Counts): Part[] => c.flatMap((n, good) => (n ? [{ n, good }] : []));
export const howMany = (parts: Part[]) => parts.reduce((t, p) => t + p.n, 0);

interface Hands {
	/** Everyone's card counts before and after (Corner the market takes from each). */
	before: number[];
	after: number[];
	/** The good stolen from or by you, when your own hand shows it. */
	named: number | null;
}

/** What `e` moves; empty when it moves nothing. */
export function transfersOf(e: Event, h: Hands): Transfer[] {
	const from = (seat: number | null, to: number | null, parts: Part[]): Transfer[] =>
		howMany(parts) ? [{ from: seat, to, parts }] : [];
	switch (e.type) {
		case 'produced':
			return e.from.flatMap((s) => {
				const parts = goodsParts(s.counts);
				return parts.length ? [{ from: null, to: s.seat, hex: s.hex, parts }] : [];
			});
		case 'discarded':
			return from(e.seat, null, goodsParts(e.cards));
		case 'took':
			return e.got
				? from(e.from, e.seat, [
						h.named === null ? { n: 1, card: 'hidden' } : { n: 1, good: h.named }
					])
				: [];
		case 'bought':
			return from(null, e.seat, [{ n: 1, card: 'dev' }]);
		case 'harvest':
			return from(null, e.seat, goodsParts(e.took));
		case 'cornered':
			return h.before.flatMap((n, s) =>
				s === e.seat ? [] : from(s, e.seat, [{ n: Math.max(0, n - h.after[s]), good: e.resource }])
			);
		case 'banked':
			return [
				...from(e.seat, null, goodsParts(e.gave)),
				...from(null, e.seat, [{ n: 1, good: e.got }])
			];
		case 'traded':
			return [...from(e.from, e.to, goodsParts(e.gave)), ...from(e.to, e.from, goodsParts(e.got))];
		case 'ash': {
			const a = e.event;
			switch (a.type) {
				case 'shield':
					return from(null, a.seat, [{ n: 1, card: 'shield' }]);
				case 'drew':
					return from(null, a.seat, [{ n: 1, card: a.track }]);
				case 'gave':
					return from(a.from, a.to, goodsParts(a.cards));
				case 'took':
					return from(null, a.seat, goodsParts(a.cards));
				case 'cistern':
					return from(null, a.seat, [{ n: 1, good: a.good }]);
			}
			return [];
		}
		case 'tide':
			return e.event.type === 'picked' ? from(null, e.event.seat, goodsParts(e.event.took)) : [];
	}
	return [];
}

/** What seat `me`'s hand gained and lost by good, over `transfers`. */
export function netOf(transfers: Transfer[], me: number): Counts {
	const net = Array<number>(GOODS.length).fill(0);
	for (const t of transfers)
		for (const p of t.parts) {
			if (!('good' in p)) continue;
			if (t.to === me) net[p.good] += p.n;
			if (t.from === me) net[p.good] -= p.n;
		}
	return net;
}
