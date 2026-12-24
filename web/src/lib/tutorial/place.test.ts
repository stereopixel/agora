import { describe, expect, test } from 'bun:test';
import { HARD, SOFT, placeCoach, type Keep } from './place.js';

const view = { w: 1280, h: 800 };
const card = { w: 280, h: 140 };
const hard = (x: number, y: number, w: number, h: number): Keep => ({ x, y, w, h, weight: HARD });

describe('placeCoach', () => {
	test('goes right of a target with room there', () => {
		const p = placeCoach({ x: 400, y: 300, w: 60, h: 60 }, card, [], view, 64);
		expect(p.side).toBe('right');
		expect(p.x).toBe(400 + 60 + 14);
		expect(p.pointer).toBe(70);
	});

	test('takes the side that covers nothing in play', () => {
		const target = { x: 400, y: 300, w: 60, h: 60 };
		const keep = [hard(470, 200, 400, 300)]; // lots in play to the right
		const p = placeCoach(target, card, keep, view, 64);
		expect(p.side).toBe('left');
		expect(p.cost).toBe(0);
	});

	test('never sits over the bar', () => {
		const p = placeCoach({ x: 600, y: 700, w: 80, h: 30 }, card, [], view, 64);
		expect(p.y + card.h).toBeLessThanOrEqual(800 - 64 - 8);
	});

	test('a soft region is covered before a hard one', () => {
		const target = { x: 320, y: 300, w: 40, h: 60 };
		const keep: Keep[] = [
			{ x: 0, y: 0, w: 290, h: 800, weight: SOFT }, // your side of the table
			{ ...hard(370, 0, 910, 800) } // the board, all in play
		];
		const p = placeCoach(target, card, keep, view, 64);
		expect(p.side).toBe('left');
	});

	test('no target: a corner', () => {
		const p = placeCoach(null, card, [], view, 64);
		expect(p.side).toBe('edge');
		expect(p.pointer).toBeNull();
	});

	test('a phone-wide target falls back to an edge clear of it', () => {
		const phone = { w: 390, h: 844 };
		const target = { x: 8, y: 120, w: 374, h: 300 };
		const p = placeCoach(target, { w: 374, h: 130 }, [hard(8, 120, 374, 300)], phone, 70);
		expect(p.cost).toBeLessThan(2);
		expect(p.y).toBeGreaterThan(420);
	});

	test('among many places to act, never over the one it points at', () => {
		const phone = { w: 390, h: 844 };
		const cards = [6, 134, 262].flatMap((x) => [120, 308].map((y) => hard(x, y, 122, 182)));
		const coach = { w: 296, h: 176 };
		for (const target of cards) {
			const p = placeCoach(target, coach, [...cards, hard(8, 500, 374, 240)], phone, 100);
			const apart =
				p.x >= target.x + target.w ||
				p.x + coach.w <= target.x ||
				p.y >= target.y + target.h ||
				p.y + coach.h <= target.y;
			expect(apart).toBe(true);
		}
	});
});
