/** What a bird of your hand still needs before it can be played (H4). Pure. */
import type { Food, PlayerView } from '#lib/engine/hedgerow.js';
import { FOODS } from '#lib/engine/hedgerow.js';
import { RULES, rowOf, total, type Bird } from './data.js';
import { eggsToPay, waysToPay } from './pay.js';

export type Need =
	| { type: 'ready' }
	/** Its habitats have no free space. */
	| { type: 'full' }
	| { type: 'eggs'; n: number }
	/** Foods of its cost you lack (`either`: one of them will do); `any`: how many more of whatever kind. */
	| { type: 'food'; foods: Food[]; any: number; either: boolean };

export function needOf(b: Bird, p: PlayerView): Need {
	const free = b.homes.map((h) => p.rows[rowOf(h)].length).filter((n) => n < 5);
	if (!free.length) return { type: 'full' };
	if (!waysToPay(b, p.food).length) {
		const lacks = FOODS.flatMap((f, i) =>
			Array.from({ length: Math.max(0, b.cost[i] - p.food[i]) }, () => f)
		);
		return {
			type: 'food',
			foods: lacks,
			any: Math.max(0, b.cost[5] - spare(b, p)),
			either: b.either
		};
	}
	const price = Math.min(...free.map((n) => RULES.eggCost[n]));
	const eggs = p.rows.flat().reduce((n, x) => n + x.eggs, 0);
	return eggsToPay(p.rows, price) ? { type: 'ready' } : { type: 'eggs', n: price - eggs };
}

/** Food left once the kinds it asks for are paid. */
const spare = (b: Bird, p: PlayerView) => total(p.food.map((n, i) => Math.max(0, n - b.cost[i])));

/** The hand with what you can play first, otherwise in the order it was drawn. */
export const readyFirst = <T extends { bird: number }>(
	hand: readonly T[],
	need: (bird: number) => Need
): T[] =>
	hand.toSorted(
		(a, b) => Number(need(b.bird).type === 'ready') - Number(need(a.bird).type === 'ready')
	);
