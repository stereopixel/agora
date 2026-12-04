import { surroundings, towardQuay, type Interval } from './scenery.js';
import { describe, expect, test } from 'bun:test';
import { MAP } from '#lib/engine/quayside.js';
import {
	BOATS,
	GARDEN,
	GARDEN_KINDS,
	MARKET,
	gardenKinds,
	gardenMap,
	openBelow,
	plazaPieces
} from './scenery.js';

describe('scenery', () => {
	test('every piece stands inside its square, and nothing stands on the same spot', () => {
		for (const list of [MARKET, GARDEN]) {
			for (const p of list) {
				expect(p.x).toBeGreaterThan(0);
				expect(p.x).toBeLessThan(1);
				expect(p.y).toBeGreaterThan(0);
				expect(p.y).toBeLessThan(1);
			}
			expect(new Set(list.map((p) => `${p.x},${p.y}`)).size).toBe(list.length);
		}
	});

	test('the left plaza is the market, the right the garden', () => {
		expect(plazaPieces(0).some((p) => p.kind === 'stall')).toBe(true);
		expect(plazaPieces(1).some((p) => p.kind === 'fountain')).toBe(true);
	});

	test('garden cells: the same every time, no neighbours alike, every kind used', () => {
		const cells: [number, number][] = [
			[0, 0],
			[3, 0],
			[0, 1],
			[3, 4],
			[0, 4],
			[1, 4],
			[0, 3],
			[3, 3],
			[2, 3]
		];
		const a = gardenKinds(cells);
		expect(gardenKinds(cells)).toEqual(a);
		const kinds = new Map(cells.map((c, i) => [c.join(','), a[i]]));
		for (const [x, y] of cells)
			for (const [dx, dy] of [
				[1, 0],
				[0, 1]
			]) {
				const n = kinds.get(`${x + dx},${y + dy}`);
				if (n) expect(n).not.toBe(kinds.get(`${x},${y}`));
			}
		const many = gardenKinds(
			Array.from({ length: 12 }, (_, i) => [i % 4, Math.floor(i / 4)] as [number, number])
		);
		expect(new Set(many).size).toBe(GARDEN_KINDS.length);
	});

	test('every garden cell of the real map has a kind, and the boats stay on the quay', () => {
		const at = gardenMap(MAP.quarters);
		const cells = MAP.quarters.flatMap((q, qi) =>
			q.features.filter(([, , k]) => !k).map(([x, y]) => `${qi},${x},${y}`)
		);
		expect(cells.length).toBeGreaterThan(0);
		expect([...at.keys()].sort()).toEqual([...cells].sort());
		for (const b of BOATS) (expect(b.f).toBeGreaterThan(0), expect(b.f).toBeLessThan(1));
	});

	test('only the lot with none beyond it shows a raised side, upright or not', () => {
		const lots = [
			{ quarter: 0, x: 0, y: 0 },
			{ quarter: 0, x: 0, y: 1 },
			{ quarter: 0, x: 1, y: 0 },
			{ quarter: 1, x: 0, y: 1 }
		];
		expect(openBelow(lots, false)).toEqual([false, true, true, true]);
		expect(openBelow(lots, true)).toEqual([false, true, true, true]);
		expect(
			openBelow(
				[
					{ quarter: 0, x: 0, y: 0 },
					{ quarter: 0, x: 1, y: 0 }
				],
				true
			)
		).toEqual([false, true]);
		expect(
			openBelow(
				[
					{ quarter: 0, x: 0, y: 0 },
					{ quarter: 0, x: 1, y: 0 }
				],
				false
			)
		).toEqual([true, true]);
	});
});

describe('the town around the town', () => {
	const cols: Interval[] = [
		[1, 5],
		[5.7, 9.7]
	];
	const rows: Interval[] = [
		[1, 6],
		[6.7, 11]
	];
	const view = { x: -12, y: -8, w: 35, h: 28 };
	const gap = 0.7;
	const cells = surroundings({ cols, rows }, view, null, gap);
	const meets = (a: Interval, b: Interval) => a[0] < b[1] - 1e-6 && b[0] < a[1] - 1e-6;

	test('nothing is built on the town’s own blocks or its streets', () => {
		for (const c of cells) {
			const onTown =
				meets([c.x, c.x + c.w], [1 - gap / 2, 9.7 + gap / 2]) &&
				meets([c.y, c.y + c.h], [1 - gap / 2, 11 + gap / 2]);
			expect(onTown).toBe(false);
		}
	});

	test('it reaches every edge of the view', () => {
		expect(Math.min(...cells.map((c) => c.x))).toBeLessThanOrEqual(view.x + gap);
		expect(Math.min(...cells.map((c) => c.y))).toBeLessThanOrEqual(view.y + gap);
		expect(Math.max(...cells.map((c) => c.x + c.w))).toBeGreaterThanOrEqual(view.x + view.w - gap);
		expect(Math.max(...cells.map((c) => c.y + c.h))).toBeGreaterThanOrEqual(view.y + view.h - gap);
	});

	test('with a harbour nothing stands in the water', () => {
		const dry = surroundings({ cols, rows }, view, 12, gap);
		expect(dry.length).toBeGreaterThan(0);
		for (const c of dry) expect(c.y + c.h).toBeLessThanOrEqual(12);
	});

	test('a block stays what it was when the view grows', () => {
		const wider = surroundings({ cols, rows }, { x: -20, y: -15, w: 50, h: 40 }, null, gap);
		for (const c of cells) expect(wider.find((d) => d.key === c.key)?.kind).toBe(c.kind);
		expect(new Set(cells.map((c) => c.kind)).size).toBeGreaterThan(1);
	});
});

describe('settling the town by its harbour', () => {
	const view = { x: -2, y: -3, w: 16, h: 14 };

	test('spare room goes above the town, leaving a strip of water below', () => {
		const v = towardQuay(view, 8, 800, []);
		expect(v.y + v.h).toBeCloseTo(8 + 0.6);
		expect(v.h).toBe(view.h);
	});

	test('it stays put with little water, or with something along the bottom to clear', () => {
		expect(towardQuay(view, 10.8, 800, [])).toEqual(view);
		expect(towardQuay(view, 8, 800, [{ x: 0, y: 690, w: 300, h: 100 }])).toEqual(view);
	});
});
