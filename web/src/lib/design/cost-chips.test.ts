import { describe, expect, test } from 'bun:test';
import { costSummary, shouldGroupCosts, type CostToken } from './cost-chips.js';

describe('CostChips helpers', () => {
	const road: CostToken[] = [
		{ id: 'brick', label: 'brick', need: 1, have: 1 },
		{ id: 'lumber', label: 'lumber', need: 1, have: 0 }
	];
	const city: CostToken[] = [
		{ id: 'grain', label: 'grain', need: 2, have: 2 },
		{ id: 'ore', label: 'ore', need: 3, have: 1 }
	];

	test('groups when dense or total need exceeds threshold', () => {
		expect(shouldGroupCosts(road, false)).toBe(false);
		expect(shouldGroupCosts(road, true)).toBe(true);
		expect(shouldGroupCosts(city, false)).toBe(true);
		expect(shouldGroupCosts(city, false, 5)).toBe(false);
	});

	test('summarises only positive needs', () => {
		expect(costSummary([...road, { id: 'zero', label: 'wool', need: 0 }])).toBe(
			'1 brick, 1 lumber'
		);
		expect(costSummary(city)).toBe('2 grain, 3 ore');
	});
});
