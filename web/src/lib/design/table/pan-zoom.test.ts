import { describe, expect, test } from 'bun:test';
import {
	IDENTITY,
	MAX_SCALE,
	applyCamera,
	clampPan,
	panBy,
	zoomAtPoint
} from './pan-zoom.js';

const base = { x: 0, y: 0, w: 20, h: 10 };
const box = { w: 400, h: 200 };

describe('pan-zoom', () => {
	test('identity leaves base view untouched', () => {
		expect(applyCamera(base, IDENTITY)).toEqual(base);
	});

	test('zoomAtPoint keeps the world point under the pointer fixed', () => {
		const sx = 300;
		const sy = 50;
		const before = applyCamera(base, IDENTITY);
		const worldX = before.x + (sx / box.w) * before.w;
		const worldY = before.y + (sy / box.h) * before.h;

		const next = zoomAtPoint(base, IDENTITY, box, sx, sy, 2);
		const after = applyCamera(base, next);
		expect(after.w).toBeCloseTo(10);
		expect(after.h).toBeCloseTo(5);
		expect(after.x + (sx / box.w) * after.w).toBeCloseTo(worldX, 5);
		expect(after.y + (sy / box.h) * after.h).toBeCloseTo(worldY, 5);
	});

	test('zooming back out to <= 1 snaps cleanly to identity', () => {
		const zoomed = zoomAtPoint(base, IDENTITY, box, 200, 100, 2);
		const back = zoomAtPoint(base, zoomed, box, 200, 100, 0.4);
		expect(back).toEqual(IDENTITY);
	});

	test('zoom clamps at MAX_SCALE', () => {
		const zoomed = zoomAtPoint(base, IDENTITY, box, 200, 100, 99);
		expect(zoomed.scale).toBe(MAX_SCALE);
	});

	test('panBy moves opposite to drag and clamps within bounds', () => {
		const zoomed = zoomAtPoint(base, IDENTITY, box, 200, 100, 2);
		const moved = panBy(base, zoomed, box, 40, -20);
		expect(moved.tx).toBeCloseTo(-1);
		expect(moved.ty).toBeCloseTo(0.5);

		const clamped = panBy(base, zoomed, box, 10_000, -10_000);
		expect(clamped).toEqual(clampPan(base, clamped));
		expect(Math.abs(clamped.tx)).toBeLessThan(base.w);
		expect(Math.abs(clamped.ty)).toBeLessThan(base.h);
	});
});
