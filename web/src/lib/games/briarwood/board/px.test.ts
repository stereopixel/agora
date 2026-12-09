import { describe, expect, test } from 'bun:test';
import { OWNER, R } from '../board.logic.js';
import { ART } from '../px.js';
import { BOARDS } from '../data.js';
import LAYOUT from './px-layout.json';
import {
	PX_UNIT,
	pathMid,
	pxBoard,
	pxGladeLayout,
	pxMap,
	pxPlaque,
	pxIdOf,
	toScene
} from './px.js';

describe('the painted map', () => {
	const map = pxMap('standard')!;

	test('every map has a scene; only the standard one has its suits painted in', () => {
		expect(map.w).toBeCloseTo(map.transform.w * PX_UNIT);
		expect(map.transform.suits).toBe(true);
		expect(pxMap('frost')!.tile.src).toContain('woods-tile-frost');
		for (const id of ['lake', 'mountain', 'frost'] as const) {
			expect(pxMap(id)).not.toBeNull();
			expect(pxMap(id)!.transform.suits).toBe(false);
		}
	});

	test('rubble lies on the Mountain’s paths as painted, not on the straight line', () => {
		const m = pxMap('mountain')!;
		const b = pxBoard(BOARDS.mountain, m);
		for (const [a, c] of BOARDS.mountain.closed) {
			const mid = pathMid(m, b, a, c);
			const [p, q] = [b.glades[a], b.glades[c]];
			// near the middle of the two glades, within the bend the painter allows
			const span = Math.hypot(q.x - p.x, q.y - p.y);
			expect(Math.hypot(mid.x - (p.x + q.x) / 2, mid.y - (p.y + q.y) / 2)).toBeLessThan(
				span * 0.15
			);
		}
	});

	test('a dealt suit gets its plaque, standing where the painter puts it', () => {
		const p = pxPlaque('fox')!;
		expect(p.src).toContain('plaque-fox');
		expect(p.y + p.h).toBeCloseTo(LAYOUT.plaque[1] * PX_UNIT);
	});

	test('glades land on the scene, a glade’s radius clear of every edge but the margin', () => {
		const b = pxBoard(BOARDS.standard, map);
		for (const g of b.glades) {
			expect(g.x).toBeGreaterThanOrEqual(R);
			expect(g.y).toBeGreaterThanOrEqual(R);
			expect(g.x).toBeLessThanOrEqual(map.w - R);
			expect(g.y).toBeLessThanOrEqual(map.h - R);
		}
		// spread evenly: the same factor on both axes, nothing stretched
		const [a, c] = [BOARDS.standard.glades[0], BOARDS.standard.glades[11]];
		const [pa, pc] = [toScene(map.transform, a), toScene(map.transform, c)];
		const k = LAYOUT.spread * map.transform.k * PX_UNIT;
		expect(pc.x - pa.x).toBeCloseTo((c.x - a.x) * k);
		expect(pc.y - pa.y).toBeCloseTo((c.y - a.y) * k);
	});

	test('a glade stands its buildings on the painted slots, warriors in front, tokens apart', () => {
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

	test('every board piece has its pixel sprite', () => {
		expect(pxIdOf('warrior-cat')).toBe('cat');
		expect(pxIdOf('warrior-otter')).toBe('trader');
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
