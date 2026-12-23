import { describe, expect, test } from 'bun:test';
import { OWNER, R } from '../board.logic.js';
import { BOARDS } from '../data.js';
import { ANIMAL, ART, portraitOf } from '../px.js';
import LAYOUT from './px-layout.json';
import { PX_UNIT, pathMid, pxGladeLayout, pxIdOf } from './px.js';
import { distPtPolyline, meetings } from './geometry.js';
import { extent, shapeBoard, withBurrow } from './shape.js';
import { HALF, PATH_HW, buildWoods, type Woods } from './woods.js';
import { SCENERY, U } from './woodsArt.js';

/** The stage's sizes: a laptop, big screens, a tablet, phones with a low and a tall board. */
const STAGES = [
	[1024, 650],
	[1504, 832],
	[2144, 832],
	[704, 416],
	[390, 340],
	[390, 520]
] as const;
const CORNER = { w: 116, h: 68 };
const MAPS = (['standard', 'frost', 'lake', 'mountain'] as const).flatMap((id) =>
	[false, true].map((burrow) => ({ id, burrow }))
);

/** Points over a plant as it is painted: foot to top, edge to edge. */
function* over(s: Woods['stamps'][number]) {
	const h = SCENERY[s.name].h * U * s.scale;
	const w = SCENERY[s.name].w * U * s.scale;
	for (const t of [0, 0.25, 0.5, 0.75, 1])
		for (const k of [-0.9, 0, 0.9]) yield { x: s.x + HALF[s.name](t) * w * k, y: s.y - t * h };
}

describe('the woods on every map and screen', () => {
	for (const { id, burrow } of MAPS)
		test(`${id}${burrow ? ' with the Burrow' : ''}: fills the stage, roads clear`, () => {
			for (const [w, h] of STAGES) {
				const at = `${w}x${h}`;
				const b = shapeBoard(burrow ? withBurrow(BOARDS[id]) : BOARDS[id], { w, h }, CORNER);
				const e = extent(b);
				// as wide for its height as the stage: within a few percent, and the ground runs on past the edge
				expect(Math.abs(e.w / e.h / (w / h) - 1), at).toBeLessThan(0.05);
				// room between the glades for their pieces
				let near = Infinity;
				b.glades.forEach((p, i) =>
					b.glades.slice(0, i).forEach((q) => {
						near = Math.min(near, Math.hypot(p.x - q.x, p.y - q.y));
					})
				);
				expect(near, at).toBeGreaterThan(2 * R);
				const woods = buildWoods(b, burrow);
				// roads meet at glades alone
				const open = (p: { x: number; y: number }) =>
					b.glades.every((g) => Math.hypot(p.x - g.x, p.y - g.y) > 1.05 * R);
				let met = 0;
				woods.lines.forEach((l, i) =>
					woods.lines.slice(0, i).forEach((m) => (met += meetings(l, m).filter(open).length))
				);
				expect(met, at).toBe(0);
				// nothing that grows covers a road or a glade; the Burrow is dug in among the trees
				const maps = BOARDS[id].glades.length;
				let covered = 0;
				for (const s of woods.stamps)
					for (const p of over(s))
						if (
							woods.lines.some((l) => distPtPolyline(p.x, p.y, l) < PATH_HW * 0.8) ||
							b.glades.some((g, i) => Math.hypot(p.x - g.x, p.y - g.y) < (i < maps ? R : R * 0.85))
						)
							covered++;
				expect(covered, at).toBe(0);
			}
		});
});

describe('the reshapeable SVG/WebP woodland board', () => {
	test('every board builds woods with a clearing at each map glade and scenery between', () => {
		for (const id of ['standard', 'frost', 'lake', 'mountain'] as const) {
			const b = shapeBoard(BOARDS[id], { w: 1280, h: 800 });
			const w = buildWoods(b);
			expect(w.clearings).toHaveLength(b.glades.length);
			expect(w.stamps.length).toBeGreaterThan(100);
			expect(w.paths).toHaveLength(b.paths.length);
			expect(w.lake !== null).toBe(id === 'lake');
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
		const scene = buildWoods(b);
		for (const [a, c] of BOARDS.mountain.closed) {
			const mid = pathMid(scene.pathMids, b, a, c);
			const [p, q] = [b.glades[a], b.glades[c]];
			const span = Math.hypot(q.x - p.x, q.y - p.y);
			expect(Math.hypot(mid.x - (p.x + q.x) / 2, mid.y - (p.y + q.y) / 2)).toBeLessThan(
				span * 0.15
			);
		}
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

	test('every board piece has a sprite, painted for the base game', () => {
		expect(pxIdOf('warrior-cat')).toBe('cat');
		expect(pxIdOf('warrior-otter')).toBe('trader');
		// the base game's sprites are painted; the expansions' are still the baked SVG ones
		expect(ART.href('cat', 1)).toBe('/art/briarwood/storybook/cat.seat-1@2x.webp');
		expect(ART.href('lizard', 1)).toContain('lizard.seat-1@2x.webp');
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

	test('every faction animal, portrait and building has a painted sprite', () => {
		const ids = [
			...Object.values(ANIMAL),
			...Object.keys(ANIMAL).map((f) => portraitOf(f as keyof typeof ANIMAL)),
			...Object.keys(OWNER).map((k) => pxIdOf(k))
		];
		for (const id of ids) expect(ART.get(id), id).toBeDefined();
	});
});
