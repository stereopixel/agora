import { describe, expect, test } from 'bun:test';
import type { Box } from './box.js';
import { placeTag } from './tag-place.js';

const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const hits = (a: Box, b: Box) =>
	a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const screen = { w: 1280, h: 800 };
const tag = { w: 70, h: 26 };

describe('a score tag covers nothing written on the card', () => {
	test('it stands beside the score where there is room', () => {
		const score = box(360, 90, 70, 20);
		const at = placeTag(score, box(318, 64, 470, 100), [score], tag, screen);
		expect(at.x).toBeGreaterThan(score.x + score.w);
		expect(Math.abs(at.y + at.h / 2 - (score.y + score.h / 2))).toBeLessThan(1);
	});

	test('a score at the end of its card: the tag goes to its other side', () => {
		const score = box(256, 72, 40, 42);
		const at = placeTag(score, box(12, 62, 294, 62), [score, box(60, 70, 110, 45)], tag, screen);
		expect(at.x + at.w).toBeLessThanOrEqual(score.x);
	});

	test('a full card: it hangs off the edge, clear of every word', () => {
		const card = box(200, 60, 120, 60);
		const written = [box(202, 62, 116, 24), box(202, 88, 116, 24)];
		const at = placeTag(box(280, 90, 36, 20), card, written, tag, screen);
		for (const w of written) expect(hits(at, w)).toBe(false);
		expect(at.y + at.h).toBeGreaterThan(card.y + card.h);
	});

	test('it never leaves the window', () => {
		const at = placeTag(box(340, 4, 46, 20), box(200, 0, 190, 30), [box(200, 0, 190, 30)], tag, {
			w: 390,
			h: 844
		});
		expect(at.x).toBeGreaterThanOrEqual(0);
		expect(at.x + at.w).toBeLessThanOrEqual(390);
		expect(at.y).toBeGreaterThanOrEqual(0);
	});
});
