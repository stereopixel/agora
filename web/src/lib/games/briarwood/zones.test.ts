import { describe, expect, test } from 'bun:test';
import { ACTIONS_ZONE, CARDS_ZONE, FACTION_ZONE, ITEMS_ZONE, SUPPORTERS_ZONE } from './zones.js';

describe('the areas of your side of the table', () => {
	test('each is named and explained', () => {
		const all = [
			CARDS_ZONE,
			SUPPORTERS_ZONE,
			ITEMS_ZONE,
			ACTIONS_ZONE,
			...Object.values(FACTION_ZONE)
		];
		for (const z of all) {
			expect(z.title.length).toBeGreaterThan(3);
			expect(z.help.length).toBeGreaterThan(40);
		}
		expect(new Set(all.map((z) => z.title)).size).toBe(all.length);
	});
});
