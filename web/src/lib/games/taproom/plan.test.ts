import { describe, expect, test } from 'bun:test';
import type { Action, PlayerView } from '#lib/engine/taproom.js';
import {
	buyable,
	canPlace,
	canRemove,
	diceAt,
	loose,
	spacesFor,
	upgradable,
	upgradesFor
} from './plan.js';

const legal: Action[] = [
	{ type: 'place', die: 1, space: { type: 'cashbox' } },
	{ type: 'place', die: 1, space: { type: 'table', index: 2 } },
	{ type: 'place', die: 2, space: { type: 'monk' } },
	{ type: 'remove', die: 7 },
	{ type: 'buy', kind: 'server' },
	{ type: 'upgrade', tile: 'brewer', returns: 0 },
	{ type: 'upgrade', tile: 'brewer', returns: 2 },
	{ type: 'upgrade', tile: 'safe', returns: 0 },
	{ type: 'done' }
];

const player = {
	dice: [
		{ id: 1, value: 3, white: true, at: null },
		{ id: 7, value: 5, white: false, at: { type: 'monk' } },
		{ id: 8, value: 6, white: true, at: { type: 'table', index: 0 } }
	]
} as unknown as PlayerView;

describe('plan', () => {
	test('spaces a die may go to come from the legal moves', () => {
		expect(spacesFor(legal, 1)).toEqual([{ type: 'cashbox' }, { type: 'table', index: 2 }]);
		expect(spacesFor(legal, 9)).toEqual([]);
		expect(canPlace(legal, 1, { type: 'table', index: 2 })).toBe(true);
		expect(canPlace(legal, 1, { type: 'table', index: 1 })).toBe(false);
	});
	test('removing, buying and flipping', () => {
		expect(canRemove(legal, 7)).toBe(true);
		expect(canRemove(legal, 1)).toBe(false);
		expect(buyable(legal)).toEqual(['server']);
		expect(upgradable(legal)).toEqual(['brewer', 'safe']);
		expect(upgradesFor(legal, 'brewer').map((a) => a.returns)).toEqual([0, 2]);
	});
	test('dice on the board and off it', () => {
		expect(loose(player).map((d) => d.id)).toEqual([1]);
		expect(diceAt(player, { type: 'table', index: 0 }).map((d) => d.id)).toEqual([8]);
		expect(diceAt(player, { type: 'table', index: 1 })).toEqual([]);
		expect(diceAt(player, { type: 'monk' }).map((d) => d.id)).toEqual([7]);
	});
});
