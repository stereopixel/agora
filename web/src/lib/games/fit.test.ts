import { describe, expect, test } from 'bun:test';
import { fitView, type KeepOut, type Spot, type View } from './fit.js';

/** Whether any spot, as drawn in `view` on a `w`-wide box, goes under a keep-out. */
function covered(spots: Spot[], view: View, w: number, keep: KeepOut[]) {
	const s = w / view.w;
	return spots.some((p) => {
		const x = (p.x - view.x) * s;
		const y = (p.y - view.y) * s;
		return keep.some((k) => {
			const dx = x - Math.max(k.x, Math.min(x, k.x + k.w));
			const dy = y - Math.max(k.y, Math.min(y, k.y + k.h));
			return Math.hypot(dx, dy) < p.r * s - 0.01;
		});
	});
}
const inside = (spots: Spot[], view: View) =>
	spots.every(
		(p) =>
			p.x - p.r >= view.x - 1e-6 &&
			p.y - p.r >= view.y - 1e-6 &&
			p.x + p.r <= view.x + view.w + 1e-6 &&
			p.y + p.r <= view.y + view.h + 1e-6
	);

const square: Spot[] = [
	{ x: 0, y: 0, r: 1 },
	{ x: 8, y: 0, r: 1 },
	{ x: 0, y: 8, r: 1 },
	{ x: 8, y: 8, r: 1 }
];

describe('fitView', () => {
	test('with nothing to keep out, the drawing fills the box and sits centred', () => {
		const v = fitView(square, { w: 1000, h: 500 }, []);
		expect(v.w / v.h).toBeCloseTo(2);
		expect(v.h).toBeCloseTo(10, 1);
		expect(v.x + v.w / 2).toBeCloseTo(4);
		expect(v.y + v.h / 2).toBeCloseTo(4);
	});

	test('corners in the side margins cost nothing', () => {
		const keep = [
			{ x: 0, y: 0, w: 200, h: 100 },
			{ x: 800, y: 0, w: 200, h: 100 }
		];
		const v = fitView(square, { w: 1000, h: 500 }, keep);
		expect(v.h).toBeCloseTo(10, 1);
		expect(covered(square, v, 1000, keep)).toBe(false);
	});

	test('a tall box moves the drawing clear of a band along the top', () => {
		const keep = [{ x: 0, y: 0, w: 400, h: 150 }];
		const v = fitView(square, { w: 400, h: 700 }, keep);
		expect(v.w).toBeCloseTo(10, 1);
		expect(covered(square, v, 400, keep)).toBe(false);
		expect(inside(square, v)).toBe(true);
	});

	test('with no room to spare it shrinks, never covers', () => {
		const keep = [{ x: 0, y: 0, w: 150, h: 150 }];
		const v = fitView(square, { w: 500, h: 500 }, keep);
		expect(v.w).toBeGreaterThan(10);
		expect(covered(square, v, 500, keep)).toBe(false);
		expect(inside(square, v)).toBe(true);
	});

	test('a wide short box with a centred top pill stays horizontally centred', () => {
		const keep = [{ x: 340, y: 0, w: 220, h: 44 }];
		const v = fitView(square, { w: 900, h: 200 }, keep);
		expect(v.x + v.w / 2).toBeCloseTo(4);
		expect(covered(square, v, 900, keep)).toBe(false);
		expect(inside(square, v)).toBe(true);
	});

	test('an unmeasured box falls back to the drawing’s own', () => {
		expect(fitView(square, { w: 0, h: 0 }, [])).toEqual({ x: -1, y: -1, w: 10, h: 10 });
	});
});
