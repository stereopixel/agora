import { describe, expect, test } from 'bun:test';
import { changedLots, offersLine } from './table.logic.js';

describe('changedLots', () => {
	test('lists changed lots by owner, then lot', () => {
		const prev = [
			{ owner: null, shop: null },
			{ owner: null, shop: null },
			{ owner: 0, shop: null }
		];
		const next = [
			{ owner: 1, shop: null },
			{ owner: 0, shop: null },
			{ owner: 0, shop: 2 }
		];
		expect(changedLots(prev, next)).toEqual([1, 2, 0]);
	});
});

describe('offersLine', () => {
	test('counts what else is waiting', () => {
		const line = offersLine({ toMe: [1, 2, 3], toPick: [], mine: [1] });
		expect(line).toBe('2 more offers to you · 1 open offer of yours · see Table');
	});
});
