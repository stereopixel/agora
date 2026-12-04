import { describe, expect, test } from 'bun:test';
import { riverTails, trees } from './scenery.js';

const view = { x: -600, y: -200, w: 2200, h: 1400 };

describe('the woods beyond the board', () => {
	test('trees reach every edge of the view and stay off the board itself', () => {
		const all = trees(view);
		expect(all.some((t) => t.x < view.x + 150)).toBe(true);
		expect(all.some((t) => t.x > view.x + view.w - 150)).toBe(true);
		expect(all.some((t) => t.y < view.y + 150)).toBe(true);
		for (const t of all) expect(t.x < -40 || t.x > 1040 || t.y < -40 || t.y > 1040).toBe(true);
	});

	test('a tree stays put as the view changes', () => {
		const wider = trees({ x: -900, y: -200, w: 2800, h: 1400 });
		for (const t of trees(view)) expect(wider).toContainEqual(t);
	});

	test('the river flows off the board from both of its ends', () => {
		const glades = [
			{ x: 100, y: 500 },
			{ x: 500, y: 500 },
			{ x: 900, y: 500 }
		];
		const tails = riverTails(glades, [
			[0, 1],
			[1, 2]
		]);
		expect(tails).toHaveLength(2);
		expect(tails[0].from).toEqual(glades[0]);
		expect(tails[0].to.x).toBeLessThan(-600);
		expect(tails[1].to.x).toBeGreaterThan(1600);
	});
});
