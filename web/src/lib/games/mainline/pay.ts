/**
 * Paying with train cards (RULES.md L5.1, L6, L7, L9.2): every way a hand can pay, the one that
 * keeps the most locomotives first. The engine lists one way per colour; a player may also choose to
 * use more locomotives (in a tunnel, playing only locomotives is safer). Pure.
 */
import { COLOURS, type Card, type HandCard, type PlayerView } from '#lib/engine/mainline.js';
import { RULES } from './data.js';

export interface Way {
	/** `CardRef`s to send. */
	cards: number[];
	faces: Card[];
	locos: number;
}

/** Ways to pay `n` cards of one of `colours`, at least `min` of them locomotives. */
export function ways(
	hand: readonly HandCard[],
	n: number,
	colours: readonly Card[],
	min = 0
): Way[] {
	const of = (c: Card) => hand.filter((h) => h.colour === c).map((h) => h.card);
	const locos = of(null);
	const out: Way[] = [];
	const way = (c: Card, own: number[], k: number) =>
		out.push({
			cards: [...own.slice(0, n - k), ...locos.slice(0, k)],
			faces: [...Array<Card>(n - k).fill(c), ...Array<Card>(k).fill(null)],
			locos: k
		});
	for (const c of colours) {
		if (c === null) continue;
		const own = of(c);
		for (let k = Math.max(min, n - own.length); k < n && k <= locos.length; k++) way(c, own, k);
	}
	if (n > 0 && locos.length >= n) way(null, [], n);
	const held = (w: Way) => (w.faces[0] ? of(w.faces[0]).length : 0);
	// fewest locomotives, then the colour you have most of
	return out.sort((a, b) => a.locos - b.locos || held(b) - held(a));
}

export function waysFor(hand: readonly HandCard[], route: number): Way[] {
	const r = RULES.routes[route];
	return ways(hand, r.len, r.colour ? [r.colour] : COLOURS, r.ferry);
}
export const waysForStation = (hand: readonly HandCard[], p: PlayerView): Way[] =>
	ways(hand, p.stations.length + 1, COLOURS);
/** More for a tunnel: the colour played, or locomotives (only those if no colour was). */
export const waysForTunnel = (hand: readonly HandCard[], colour: Card, extra: number): Way[] =>
	ways(hand, extra, colour ? [colour] : []);

/** The hand by colour, most first, locomotives last. */
export function grouped(hand: readonly HandCard[]): { colour: Card; n: number }[] {
	return [...COLOURS, null]
		.map((colour) => ({ colour, n: hand.filter((h) => h.colour === colour).length }))
		.filter((g) => g.n > 0)
		.sort((a, b) => Number(a.colour === null) - Number(b.colour === null) || b.n - a.n);
}
