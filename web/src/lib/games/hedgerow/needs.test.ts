import { expect, test } from 'bun:test';
import type { PlayerView } from '#lib/engine/hedgerow.js';
import { RULES, type Bird } from './data.js';
import { needOf, readyFirst } from './needs.js';

const player = (food: number[], rows: number[] = [0, 0, 0], eggs = 0) =>
	({
		food,
		rows: rows.map((n) =>
			Array.from({ length: n }, (_, i) => ({ bird: 0, eggs: i ? 0 : eggs, tucked: 0, stored: [] }))
		)
	}) as unknown as PlayerView;
const b = (over: Partial<Bird>) =>
	({
		...RULES.birds[0],
		homes: ['copse'],
		either: false,
		cost: [2, 0, 1, 0, 0, 0],
		...over
	}) as Bird;

test('names the foods still missing', () => {
	expect(needOf(b({}), player([1, 0, 0, 0, 0]))).toEqual({
		type: 'food',
		foods: ['grub', 'berry'],
		any: 0,
		either: false
	});
	expect(needOf(b({ either: true }), player([0, 0, 0, 0, 0]))).toMatchObject({ either: true });
	expect(needOf(b({ cost: [0, 0, 0, 0, 0, 2] }), player([1, 0, 0, 0, 0]))).toEqual({
		type: 'food',
		foods: [],
		any: 1,
		either: false
	});
});

test('ready, short of an egg, or with nowhere to go', () => {
	const paid = [2, 0, 1, 0, 0];
	expect(needOf(b({}), player(paid))).toEqual({ type: 'ready' });
	expect(needOf(b({}), player(paid, [1, 0, 0]))).toEqual({ type: 'eggs', n: 1 });
	expect(needOf(b({}), player(paid, [1, 0, 0], 1))).toEqual({ type: 'ready' });
	expect(needOf(b({}), player(paid, [5, 0, 0], 3))).toEqual({ type: 'full' });
});

test('what can be played comes first, the rest as drawn', () => {
	const hand = [{ bird: 1 }, { bird: 2 }, { bird: 3 }];
	const need = (id: number) => (id === 3 ? { type: 'ready' as const } : { type: 'full' as const });
	expect(readyFirst(hand, need).map((c) => c.bird)).toEqual([3, 1, 2]);
});
