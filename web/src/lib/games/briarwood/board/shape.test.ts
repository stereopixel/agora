import { describe, expect, test } from 'bun:test';
import { R } from '../board.logic.js';
import { BOARDS } from '../data.js';
import { extent, shapeBoard } from './shape.js';

const gaps = (b: (typeof BOARDS)['standard']) =>
	b.paths.map(([a, c]) => Math.hypot(b.glades[a].x - b.glades[c].x, b.glades[a].y - b.glades[c].y));

describe('the map drawn to fit its stage', () => {
	for (const map of Object.values(BOARDS)) {
		test(`${map.id}: clearings stay well apart, with a route to see between them`, () => {
			const b = shapeBoard(map, { w: 800, h: 800 });
			for (const [i, a] of b.glades.entries())
				for (const c of b.glades.slice(i + 1))
					expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(2 * R + 40);
			expect(Math.min(...gaps(b))).toBeGreaterThan(Math.min(...gaps(map)) * 1.25);
		});

		test(`${map.id}: spreads sideways in a wide stage, upwards in a tall one`, () => {
			const square = extent(shapeBoard(map, { w: 800, h: 800 }));
			const wide = extent(shapeBoard(map, { w: 1200, h: 800 }));
			const tall = extent(shapeBoard(map, { w: 700, h: 1000 }));
			expect(wide.w / wide.h).toBeGreaterThan(square.w / square.h);
			expect(tall.w / tall.h).toBeLessThan(square.w / square.h);
		});
	}

	test('never stretches past reason', () => {
		const e = extent(shapeBoard(BOARDS.standard, { w: 4000, h: 500 }));
		expect(e.w / e.h).toBeLessThan(1.6);
	});

	test('keeps the same glades, paths and forests', () => {
		const b = shapeBoard(BOARDS.standard, { w: 900, h: 700 });
		expect(b.paths).toEqual(BOARDS.standard.paths);
		expect(b.glades.map((g) => g.index)).toEqual(BOARDS.standard.glades.map((g) => g.index));
		expect(b.forests).toHaveLength(BOARDS.standard.forests.length);
	});
});
