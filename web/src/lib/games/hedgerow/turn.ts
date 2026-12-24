/** A turn as it goes: whose, in which habitat, how far along its birds, and what it came to. Pure. */
import type { Habitat, PlayerView, PublicView } from '#lib/engine/hedgerow.js';
import { FOODS, HABITATS } from '#lib/engine/hedgerow.js';
import { bird, spotKey, total } from './data.js';

export interface TurnNow {
	seat: number;
	/** The habitat used; null when a bird was played. */
	habitat: Habitat | null;
	/** The bird that called last (`spotKey`). */
	spot: string | null;
}

/** The turn being taken, once something was done in it. */
export function turnNow(pub: PublicView | null): TurnNow | null {
	if (!pub || pub.phase !== 'playing' || pub.current === null) return null;
	// alone, every turn is yours: between two of them nothing is asked
	if (pub.players.length === 1 && !pub.ask) return null;
	let spot: string | null = null;
	for (const e of pub.events.toReversed()) {
		if (e.type === 'round' || e.type === 'surveyed') return null;
		if (e.type === 'power' && e.seat === pub.current) spot ??= spotKey(e.spot);
		if (e.type !== 'used' && e.type !== 'played') continue;
		if (e.seat !== pub.current) return null;
		if (e.type === 'played') return { seat: e.seat, habitat: null, spot };
		return { seat: e.seat, habitat: e.habitat, spot };
	}
	return null;
}

/** The birds of a row that call when it is used, in the order they do (from the right), by column. */
export const callers = (p: PlayerView, h: Habitat): number[] =>
	p.rows[HABITATS.indexOf(h)]
		.flatMap((b, col) => (bird(b.bird).power.type === 'calls' ? [col] : []))
		.reverse();

export type Gain = 'bird' | 'egg' | 'card' | 'tuck' | 'stored' | (typeof FOODS)[number];

/** What changed for a player over a turn: only what there is more or less of. */
export function gains(was: PlayerView, now: PlayerView): { of: Gain; n: number }[] {
	const sum = (p: PlayerView, f: (b: PlayerView['rows'][number][number]) => number) =>
		p.rows.flat().reduce((n, b) => n + f(b), 0);
	const all: [Gain, number][] = [
		['bird', now.rows.flat().length - was.rows.flat().length],
		...FOODS.map((f, i): [Gain, number] => [f, now.food[i] - was.food[i]]),
		['egg', sum(now, (b) => b.eggs) - sum(was, (b) => b.eggs)],
		['card', now.hand - was.hand],
		['stored', sum(now, (b) => total(b.stored)) - sum(was, (b) => total(b.stored))],
		['tuck', sum(now, (b) => b.tucked) - sum(was, (b) => b.tucked)]
	];
	return all.filter(([, n]) => n).map(([of, n]) => ({ of, n }));
}
