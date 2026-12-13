import { describe, expect, test } from 'bun:test';
import { IDENTITY, clampPan } from './pan-zoom.js';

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
});
