import { describe, expect, test } from 'bun:test';
import { OWNER, R } from '../board.logic.js';
import { BOARDS } from '../data.js';
import { ART } from '../px.js';
import LAYOUT from './px-layout.json';
import { PX_UNIT, pathMid, pxGladeLayout, pxIdOf, pxPlaque } from './px.js';
import { extent, shapeBoard } from './shape.js';
import { buildTerrainScene } from './svgTerrain.js';

describe('the reshapeable SVG/WebP woodland board', () => {
	test('every biome builds a terrain scene with dense non-overlapping trees and water', () => {
		for (const id of ['standard', 'lake', 'mountain', 'frost'] as const) {
			const b = shapeBoard(BOARDS[id], { w: 1280, h: 800 });
			const scene = buildTerrainScene(b, false);
			expect(scene.clearings).toHaveLength(b.glades.length);
			expect(scene.stamps.length).toBeGreaterThan(150);
			if (id !== 'mountain') expect(scene.water.length).toBeGreaterThan(0);
		}
	});

	test('shapeBoard adapts cleanly to desktop landscape and phone portrait', () => {
		const wide = extent(shapeBoard(BOARDS.standard, { w: 1600, h: 900 }));
		const tall = extent(shapeBoard(BOARDS.standard, { w: 390, h: 844 }));
		expect(wide.w / wide.h).toBeGreaterThan(tall.w / tall.h);
		for (const g of shapeBoard(BOARDS.lake, { w: 390, h: 844 }).glades) {
			expect(g.x).toBeGreaterThanOrEqual(R);
			expect(g.y).toBeGreaterThanOrEqual(R);
		}
	});

	test('rubble lies on the Mountain’s curved path midpoints', () => {
		const b = shapeBoard(BOARDS.mountain, { w: 1200, h: 900 });
		const scene = buildTerrainScene(b, false);
		for (const [a, c] of BOARDS.mountain.closed) {
			const mid = pathMid(scene.pathMids, b, a, c);
			const [p, q] = [b.glades[a], b.glades[c]];
			const span = Math.hypot(q.x - p.x, q.y - p.y);
			expect(Math.hypot(mid.x - (p.x + q.x) / 2, mid.y - (p.y + q.y) / 2)).toBeLessThan(
				span * 0.15
			);
		}
	});

	test('a dealt suit gets its WebP wooden plaque at the layout anchor', () => {
		const p = pxPlaque('fox')!;
		expect(p.src).toContain('plaque-fox.webp');
		expect(p.y + p.h).toBeCloseTo(LAYOUT.plaque[1] * PX_UNIT);
	});

	test('a glade stands its buildings on the slot pads, warriors in front, tokens apart', () => {
		for (const n of [1, 2, 3]) {
			const l = pxGladeLayout({ warriors: 2, slots: n, tokens: ['timber', 'timber', 'dam'] });
			expect(l.slots).toHaveLength(n);
			const want = (LAYOUT.slots as Record<string, number[][]>)[String(n)];
			l.slots.forEach((s, i) => {
				expect(s.x).toBeCloseTo(want[i][0] * PX_UNIT);
				expect(s.y).toBeCloseTo((want[i][1] + LAYOUT.buildingFoot) * PX_UNIT);
			});
			expect(l.warriors).toHaveLength(2);
			for (const w of l.warriors) expect(w.y).toBeGreaterThan(Math.max(...l.slots.map((s) => s.y)));
			expect(l.tokens.map((t) => [t.token, t.n])).toEqual([
				['dam', 1],
				['timber', 2]
			]);
		}
	});

	test('every board piece has its baked SVG→WebP sprite', () => {
		expect(pxIdOf('warrior-cat')).toBe('cat');
		expect(pxIdOf('warrior-otter')).toBe('trader');
		expect(ART.href('cat', 1)).toBe('/art/briarwood/svg/cat.seat-1.webp');
		expect(ART.get(pxIdOf('mill'))?.seats).toBe(true);
		expect(ART.get(pxIdOf('ruin'))?.seats).toBe(false);
		const pieces = [
			...Object.keys(OWNER),
			...['timber', 'dam', 'unrest', 'trade', 'tunnel', 'plot', 'rubble', 'tower', 'ferry'],
			...['cat', 'eagle', 'hedgehog', 'lizard', 'otter', 'mole', 'crow'].map((a) => `warrior-${a}`),
			'pawn-otter'
		];
		for (const p of pieces) expect(ART.get(pxIdOf(p)), p).toBeDefined();
	});
});
