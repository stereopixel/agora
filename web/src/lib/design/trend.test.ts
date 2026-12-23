import { describe, expect, test } from 'bun:test';
import { niceRange, niceTicks, spacedLabels, spreadLabels } from './trend.js';

describe('niceRange', () => {
	test('fitted to the lines: from a round step under the lowest', () => {
		expect(niceRange(410_000, 980_000)).toEqual([400_000, 600_000, 800_000, 1_000_000]);
		expect(niceRange(-30, 70)).toEqual([-50, -25, 0, 25, 50, 75]);
	});
	test('all one value: from zero', () => {
		expect(niceRange(50, 50)).toEqual([0, 20, 40, 60]);
	});
});

describe('niceTicks', () => {
	test('round steps from 0 past the top', () => {
		expect(niceTicks(861_000)).toEqual([0, 250_000, 500_000, 750_000, 1_000_000]);
		expect(niceTicks(26)).toEqual([0, 10, 20, 30]);
		expect(niceTicks(100)).toEqual([0, 25, 50, 75, 100]);
	});
	test('nothing to show: just 0', () => {
		expect(niceTicks(0)).toEqual([0]);
	});
});

describe('spreadLabels', () => {
	test('labels too close are moved apart, in place otherwise', () => {
		expect(spreadLabels([100, 104, 200], 14, 0, 300)).toEqual([100, 114, 200]);
	});
	test('kept inside the box, pushed back up from the bottom', () => {
		expect(spreadLabels([295, 298], 14, 0, 300)).toEqual([286, 300]);
	});
	test('the order given is kept', () => {
		expect(spreadLabels([50, 10], 14, 0, 300)).toEqual([50, 10]);
	});
});

test('points tick in whole steps', () => {
	expect(niceTicks(10).every(Number.isInteger)).toBe(true);
});
test('crowded labels: every few, and always the last', () => {
	expect(spacedLabels(5, 400, 24)).toEqual([0, 1, 2, 3, 4]);
	expect(spacedLabels(26, 200, 24)).toEqual([0, 3, 6, 9, 12, 15, 18, 21, 25]);
	expect(spacedLabels(1, 0, 24)).toEqual([0]);
});
