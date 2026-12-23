import { describe, expect, test } from 'bun:test';
import { mul, sidesOf, topOf, turn } from './dice3d.js';

describe('a die', () => {
	test('has every number once, and opposite sides add up to 7', () => {
		for (let n = 1; n <= 6; n++) {
			const s = sidesOf(n);
			expect(s.toSorted()).toEqual([1, 2, 3, 4, 5, 6]);
			expect([s[0] + s[1], s[2] + s[3], s[4] + s[5]]).toEqual([7, 7, 7]);
		}
	});

	test('shows the number rolled on top however it lies on the table', () => {
		for (const lie of [0, 0.4, -0.6, 2])
			for (let n = 1; n <= 6; n++) expect(sidesOf(n)[topOf(turn([0, 1, 0], lie))]).toBe(n);
	});

	test('whole rolls bring the same side back up; half a roll turns it over', () => {
		const at = (turns: number) =>
			topOf(mul(turn([1, 0, 0.3], turns * Math.PI * 2), turn([0, 1, 0], 0.4)));
		expect(at(3)).toBe(0);
		expect(at(2.5)).toBe(1);
	});
});
