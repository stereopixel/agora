import { describe, expect, test } from 'bun:test';
import { add, toggle, undo } from './staged.js';

describe('staged moves', () => {
	test('add piles up, refuses past the cap, and a cap of 1 replaces', () => {
		expect(add([1, 2], 3)).toEqual([1, 2, 3]);
		expect(add([1, 2], 3, 2)).toEqual([1, 2]);
		expect(add([1], 2, 1)).toEqual([2]);
		expect(add([], 2, 1)).toEqual([2]);
	});

	test('toggle takes back a staged step and adds a new one', () => {
		expect(toggle([1, 2], 2)).toEqual([1]);
		expect(toggle([1], 2)).toEqual([1, 2]);
		const same = (a: { lot: number }, b: { lot: number }) => a.lot === b.lot;
		expect(toggle([{ lot: 4 }], { lot: 4 }, same)).toEqual([]);
		expect(toggle([1, 2, 3], 4, Object.is, 3)).toEqual([1, 2, 3]);
	});

	test('undo drops only the newest step', () => {
		expect(undo([1, 2, 3])).toEqual([1, 2]);
		expect(undo([])).toEqual([]);
	});

	test('nothing is changed in place', () => {
		const list = [1, 2];
		add(list, 3);
		toggle(list, 1);
		undo(list);
		expect(list).toEqual([1, 2]);
	});
});
