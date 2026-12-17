import { describe, expect, test } from 'bun:test';
import { MAP } from '#lib/engine/quayside.js';
import { placed } from './paint.js';
import { ART } from './px.js';
import { getTownLayoutForAspect, pickTownMode, type Rect } from './town.js';

const inside = (p: { x: number; y: number }, r: Rect, e = 1e-6) =>
	p.x > r.x + e && p.x < r.x + r.w - e && p.y > r.y + e && p.y < r.y + r.h - e;
const overlap = (a: Rect, b: Rect) =>
	a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe.each([
	['tall', 0.6],
	['medium', 1.0],
	['wide', 1.6]
] as const)('the %s town', (mode, aspect) => {
	const town = getTownLayoutForAspect(aspect);
	const lots = town.lotAt.map((o) => ({ ...o, w: 1, h: 1 }));

	test('is laid out in its mode', () => {
		expect(pickTownMode(aspect)).toBe(mode);
		expect(town.mode).toBe(mode);
		expect(town.width).toBeGreaterThan(0);
		expect(town.height).toBeGreaterThan(town.waterY);
	});

	test('every lot lies on its own quarter plinth', () => {
		expect(lots).toHaveLength(MAP.lots.length);
		lots.forEach((l, i) => {
			const p = town.plinths[town.lotPlinth[i]];
			expect(p.kind).toBe('quarter');
			expect(l.x).toBeGreaterThanOrEqual(p.top.x - 1e-9);
			expect(l.y).toBeGreaterThanOrEqual(p.top.y - 1e-9);
			expect(l.x + 1).toBeLessThanOrEqual(p.top.x + p.top.w + 1e-9);
			expect(l.y + 1).toBeLessThanOrEqual(p.top.y + p.top.h + 1e-9);
		});
	});

	test('blocks do not overlap and sit above the quay', () => {
		const tops = town.plinths.map((p) => p.top);
		tops.forEach((a, i) => {
			expect(a.y + a.h + town.raise).toBeLessThanOrEqual(town.quayY);
			tops.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false));
		});
	});

	test('no prop stands on a lot', () => {
		for (const s of town.stamps) {
			const hit = lots.findIndex((l) => inside(s, l));
			expect({ id: s.id, lot: hit }).toEqual({ id: s.id, lot: -1 });
		}
	});

	test('each bike leans on a block: on its top or against its brick face', () => {
		const bikes = town.stamps.filter((s) => s.id === 'bicycle');
		expect(bikes.length).toBeGreaterThan(0);
		for (const s of bikes) {
			const leans = town.plinths.some(({ top: t }) => {
				const foot = t.y + t.h + town.raise;
				const across = s.x > t.x && s.x < t.x + t.w;
				return across && (inside(s, t) || (s.y >= foot && s.y < foot + 0.2));
			});
			expect({ at: [s.x, s.y], leans }).toEqual({ at: [s.x, s.y], leans: true });
		}
	});

	test('every prop is in the painted set and stands on its spot', () => {
		for (const s of town.stamps) {
			expect(ART.get(s.id)).toBeDefined();
			const p = placed(s)!;
			expect(p.x).toBeLessThanOrEqual(s.x);
			expect(p.x + p.w).toBeGreaterThanOrEqual(s.x);
			expect(p.y).toBeLessThan(s.y);
		}
	});

	test('props are drawn back to front', () => {
		const ys = town.stamps.map((s) => s.y);
		expect(ys).toEqual([...ys].sort((a, b) => a - b));
	});

	test('is the same every time', () => {
		expect(getTownLayoutForAspect(aspect)).toBe(town);
		expect(JSON.stringify(town)).toBe(JSON.stringify(getTownLayoutForAspect(aspect + 0.01)));
	});
});
