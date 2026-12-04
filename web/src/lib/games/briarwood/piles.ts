/** The discard pile as it is browsed: newest first, by suit if asked (anyone may look, R1.2). */
import type { CardView, Suit } from '#lib/engine/briarwood.js';
import { cardOf } from './data.js';

export type PileTab = 'discard' | 'dominance' | 'items';

const suitOf = (c: CardView) => (c.face === null ? undefined : cardOf(c.face)?.suit);

export function bySuit(cards: CardView[], suit: Suit | null): CardView[] {
	return [...cards].reverse().filter((c) => suit === null || suitOf(c) === suit);
}

export function suitCounts(cards: CardView[]): Record<Suit, number> {
	const out: Record<Suit, number> = { fox: 0, rabbit: 0, mouse: 0, bird: 0 };
	for (const c of cards) {
		const s = suitOf(c);
		if (s) out[s]++;
	}
	return out;
}
