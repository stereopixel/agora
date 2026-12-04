import { describe, expect, test } from 'bun:test';
import { scenery } from './scenery.js';

const field = Array.from({ length: 200 }, (_, i) => ({
	x: (i % 20) * 1.7,
	y: Math.floor(i / 20) * 1.5
}));

describe('what lies on the wasteland round the continent', () => {
	test('quiet: only some hexes carry anything, the same every time', () => {
		const marks = scenery(field);
		expect(marks.length).toBeGreaterThan(20);
		expect(marks.length).toBeLessThan(field.length / 2);
		expect(scenery(field)).toEqual(marks);
	});

	test('each mark stays inside its hex', () => {
		for (const m of scenery(field))
			expect(field.some((h) => Math.hypot(h.x - m.x, h.y - m.y) <= 0.5 + 1e-9)).toBe(true);
	});
});
