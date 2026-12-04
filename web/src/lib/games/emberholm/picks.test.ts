import { describe, expect, test } from 'bun:test';
import { canAdd, cyclePick, pickList, stepPick } from './picks.js';

const max = [2, 1, 0, 3, 3];

describe('stepPick', () => {
	test('adds and removes one at a time', () => {
		expect(stepPick([0, 0, 0, 0, 0], 0, 1, max)).toEqual([1, 0, 0, 0, 0]);
		expect(stepPick([2, 0, 0, 0, 0], 0, -1, max)).toEqual([1, 0, 0, 0, 0]);
	});
	test('stays within 0 and the max of the good', () => {
		expect(stepPick([2, 0, 0, 0, 0], 0, 1, max)).toEqual([2, 0, 0, 0, 0]);
		expect(stepPick([0, 0, 0, 0, 0], 0, -1, max)).toEqual([0, 0, 0, 0, 0]);
		expect(stepPick([0, 0, 0, 0, 0], 2, 1, max)).toEqual([0, 0, 0, 0, 0]);
	});
	test('a step past the cap does nothing (no wrapping to zero)', () => {
		const v = [2, 1, 0, 0, 0];
		expect(stepPick(v, 3, 1, max, 3)).toBe(v);
		expect(stepPick(v, 0, -1, max, 3)).toEqual([1, 1, 0, 0, 0]);
	});
	test('canAdd and pickList', () => {
		expect(canAdd([2, 0, 0, 0, 0], 0, max)).toBe(false);
		expect(canAdd([1, 1, 0, 0, 0], 3, max, 2)).toBe(false);
		expect(canAdd([1, 0, 0, 0, 0], 3, max, 2)).toBe(true);
		expect(pickList([0, 2, 0, 1])).toEqual([1, 1, 3]);
	});
});

describe('cyclePick', () => {
	test('adds one, then wraps to none once all of the good are picked', () => {
		expect(cyclePick([0, 0, 0, 0, 0], 3, max)).toEqual([0, 0, 0, 1, 0]);
		expect(cyclePick([0, 0, 0, 2, 0], 3, max)).toEqual([0, 0, 0, 3, 0]);
		expect(cyclePick([0, 0, 0, 3, 0], 3, max)).toEqual([0, 0, 0, 0, 0]);
	});
	test('at the cap, a picked good goes back to none and an unpicked one stays', () => {
		const v = [2, 1, 0, 0, 0];
		expect(cyclePick(v, 0, max, 3)).toEqual([0, 1, 0, 0, 0]);
		expect(cyclePick(v, 3, max, 3)).toBe(v);
	});
});
