import { describe, expect, test } from 'bun:test';
import { IDENTITY, applyCamera, clampPan, frameBox } from './pan-zoom.js';

const base = { x: 0, y: 0, w: 1000, h: 600 };

describe('clampPan', () => {
	test('returns the same object reference when already within bounds', () => {
		const cam = { scale: 2, tx: 10, ty: -15 };
		expect(clampPan(base, cam)).toBe(cam);
	});

	test('clamps out-of-bounds pan offsets and collapses near-identity scale', () => {
		const far = clampPan(base, { scale: 2, tx: 9999, ty: -9999 });
		expect(far.tx).toBeLessThan(9999);
		expect(far.ty).toBeGreaterThan(-9999);
		expect(clampPan(base, { scale: 1, tx: 50, ty: 50 })).toBe(IDENTITY);
	});

	test('clamps portrait width-fit view strictly inside painted canvas bounds', () => {
		const portraitBase = { x: -4.4, y: 0, w: 20.5, h: 20.8 };
		const bounds = { x0: 0, y0: 0, x1: 11.7, y1: 20.8 };
		const zoomed = clampPan(portraitBase, { scale: 2.09, tx: 100, ty: -100 }, bounds);
		const view = applyCamera(portraitBase, zoomed);
		expect(view.x).toBeGreaterThanOrEqual(bounds.x0 - 1e-6);
		expect(view.x + view.w).toBeLessThanOrEqual(bounds.x1 + 1e-6);
		expect(view.y).toBeGreaterThanOrEqual(bounds.y0 - 1e-6);
		expect(view.y + view.h).toBeLessThanOrEqual(bounds.y1 + 1e-6);
	});
});

describe('frameBox', () => {
	const base = { x: 0, y: 0, w: 20, h: 40 };
	const room = { w: 400, h: 800 };
	test('a small box low on the board is zoomed into the part clear above the card', () => {
		const box = { x0: 8, y0: 34, x1: 12, y1: 36 };
		const cam = frameBox(base, box, room, 400);
		const v = applyCamera(base, cam);
		const px = 400 / v.w;
		// the box's middle sits in the middle of the clear part, and the whole box shows there
		expect(((box.y0 + box.y1) / 2 - v.y) * px).toBeCloseTo(200, 0);
		expect((box.y1 - v.y) * px).toBeLessThanOrEqual(400);
		expect(cam.scale).toBeGreaterThan(1);
	});
	test('a box as big as the board zooms only a little, never past the fit', () => {
		const cam = frameBox(base, { x0: 0, y0: 0, x1: 20, y1: 40 }, room, 400);
		expect(cam.scale).toBeCloseTo(1.25);
	});
});
