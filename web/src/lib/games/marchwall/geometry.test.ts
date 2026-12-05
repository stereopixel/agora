import { describe, expect, test } from 'bun:test';
import { LAYOUTS, type Piece } from '#lib/engine/marchwall.js';
import {
	boardSpot,
	piecesOf,
	pieceName,
	shapeOf,
	spotOf,
	turnAttr,
	turnPoint
} from './geometry.js';

const all = LAYOUTS.map((t, layout) => ({ t, layout }));

describe('tile frame', () => {
	test('every layout has a shape for each segment the engine knows', () => {
		for (const { t, layout } of all) {
			const s = shapeOf(layout);
			expect(s.towns.length).toBe(t.towns.length);
			expect(s.roads.length).toBe(t.roads.length);
			expect(s.fields.length).toBe(t.fields.length);
			if (t.roads.length > 2) expect(s.village).toBe(true);
			expect(!!s.banner).toBe(t.banner);
			expect(!!s.spots.priory).toBe(t.priory);
		}
	});

	test('follower spots are inside the tile and far enough apart to tap', () => {
		for (const { layout, t } of all) {
			const at = piecesOf(layout, true).map((p) => spotOf(layout, p));
			for (const [i, [x, y]] of at.entries()) {
				expect(Math.min(x, y)).toBeGreaterThan(0);
				expect(Math.max(x, y)).toBeLessThan(100);
				for (const [u, v] of at.slice(i + 1)) {
					expect(Math.hypot(x - u, y - v), t.id).toBeGreaterThanOrEqual(23.9);
				}
			}
		}
	});

	test('pieces come in the engine order, fields only with Farmers', () => {
		for (const { t, layout } of all) {
			const base = t.towns.length + t.roads.length + (t.priory ? 1 : 0);
			expect(piecesOf(layout, false).length).toBe(base);
			expect(piecesOf(layout, true).length).toBe(base + t.fields.length);
		}
	});

	test('a quarter turn is clockwise', () => {
		expect(turnPoint([50, 0], 1)).toEqual([100, 50]);
		expect(turnPoint([10, 20], 2)).toEqual([90, 80]);
		expect(turnPoint([50, 0], 3)).toEqual([0, 50]);
		expect(turnPoint([10, 20], 4)).toEqual([10, 20]);
		expect(turnAttr(5)).toBe('rotate(90 50 50)');
		expect(boardSpot({ x: -1, y: 2, tile: 0, rot: 0 }, { town: 0 })).toEqual([
			spotOf(0, { town: 0 })[0] - 100,
			spotOf(0, { town: 0 })[1] + 200
		]);
	});

	test('pieces have their role names', () => {
		const names: Piece[] = [{ town: 0 }, { road: 0 }, 'priory', { meadow: 0 }];
		expect(names.map(pieceName)).toEqual(['knight', 'traveller', 'monk', 'herder']);
	});
});
