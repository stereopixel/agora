import { describe, expect, test } from 'bun:test';
import { markOf, onlyGlade } from './marks.js';

describe('where you can act', () => {
	const none = { targets: new Set<number>(), from: null, chosen: [] };
	test('nothing is marked until an action is pressed', () => {
		for (let g = 0; g < 12; g++) expect(markOf(g, none)).toBeNull();
	});
	test('an action marks its glades, and only those', () => {
		const c = { ...none, targets: new Set([2, 5]) };
		expect([2, 5, 6].map((g) => markOf(g, c))).toEqual(['mark', 'mark', null]);
	});
	test('a move shows where it starts, then where it can go', () => {
		const c = { targets: new Set([5]), from: 2, chosen: [] };
		expect([2, 5].map((g) => markOf(g, c))).toEqual(['from', 'mark']);
	});
	test('once chosen, the others hold still', () => {
		const c = { targets: new Set([2, 5]), from: null, chosen: [5] };
		expect([2, 5].map((g) => markOf(g, c))).toEqual(['still', 'chosen']);
	});
	test('one legal glade is picked for you', () => {
		expect(onlyGlade(new Set([4]), 0)).toBe(4);
		expect(onlyGlade(new Set([4]), 1)).toBeNull();
		expect(onlyGlade(new Set([4, 5]), 0)).toBeNull();
	});
});
