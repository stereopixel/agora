import { expect, test } from 'bun:test';
import views from '#lib/design/emberholm-views.json';
import type { PublicView } from '#lib/engine/emberholm.js';
import { leftOf } from './actions.js';
import { landedOf } from './held.js';

test('what is left to build: the supply less what stands', () => {
	const pub = views.main.public as unknown as PublicView;
	const p = pub.players[0];
	expect(leftOf(pub, 0, null)).toEqual({
		road: 15 - p.roads,
		settlement: 5 - p.settlements,
		city: 4 - p.cities,
		card: pub.devDeck
	});
});
test('only what has landed in your hand counts as a change', () => {
	const hold = {
		'flow:1': { seat: 0, goods: [2, 0, 0, 0, 0, 0, 0, 0] },
		'flow:2': { seat: 0, goods: [1, 0, 0, 0, 0, 0, 0, 0] },
		'flow:3': { seat: 1, goods: [5, 0, 0, 0, 0, 0, 0, 0] },
		dice: {}
	};
	expect(landedOf(hold, new Set(['flow:2']), 0)[0]).toBe(2);
	expect(landedOf(undefined, new Set(), 0)[0]).toBe(0);
});
