import { describe, expect, test } from 'bun:test';
import { alongSegment, atPoint, inDisc, nearest, unitsPerPixel, type Target } from './board-hit.js';

const named = (name: string, distance: Target['distance'], log: string[]): Target => ({
	distance,
	hit: () => log.push(name)
});

describe('board near misses', () => {
	test('the nearest target within reach wins', () => {
		const log: string[] = [];
		const ts = [named('a', atPoint({ x: 0, y: 0 }), log), named('b', atPoint({ x: 1, y: 0 }), log)];
		nearest({ x: 0.7, y: 0.1 }, 0.5, ts)?.hit();
		nearest({ x: 0.2, y: 0 }, 0.5, ts)?.hit();
		expect(log).toEqual(['b', 'a']);
	});

	test('nothing within reach: no move', () => {
		const ts = [named('a', atPoint({ x: 0, y: 0 }), [])];
		expect(nearest({ x: 0.6, y: 0 }, 0.5, ts)).toBeNull();
		expect(nearest({ x: 0.5, y: 0 }, 0.5, ts)).not.toBeNull();
		expect(nearest({ x: 0, y: 0 }, 0.5, [])).toBeNull();
	});

	test('segments measure to their closest point, ends included', () => {
		const d = alongSegment({ x: 0, y: 0 }, { x: 2, y: 0 });
		expect(d({ x: 1, y: 0.3 })).toBeCloseTo(0.3);
		expect(d({ x: -0.4, y: 0 })).toBeCloseTo(0.4);
		expect(d({ x: 2.3, y: 0.4 })).toBeCloseTo(0.5);
		// a zero-length side is a point
		expect(alongSegment({ x: 1, y: 1 }, { x: 1, y: 1 })({ x: 1, y: 2 })).toBeCloseTo(1);
	});

	test('discs are hit anywhere inside', () => {
		const d = inDisc({ x: 0, y: 0 }, 0.8);
		expect(d({ x: 0.5, y: 0 })).toBe(0);
		expect(d({ x: 1, y: 0 })).toBeCloseTo(0.2);
	});

	test('a corner beats the side it ends when the tap is nearer the corner', () => {
		const log: string[] = [];
		// the board trims each side short of its corners, as it draws them
		const ts = [
			named('side', alongSegment({ x: 0.12, y: 0 }, { x: 0.88, y: 0 }), log),
			named('corner', atPoint({ x: 0, y: 0 }), log)
		];
		nearest({ x: -0.1, y: -0.05 }, 0.3, ts)?.hit();
		nearest({ x: 0.5, y: 0.1 }, 0.3, ts)?.hit();
		expect(log).toEqual(['corner', 'side']);
	});

	test('reach in board units grows as the board is drawn smaller', () => {
		expect(28 * unitsPerPixel({ a: 56, b: 0 })).toBeCloseTo(0.5);
		expect(28 * unitsPerPixel({ a: 28, b: 0 })).toBeCloseTo(1);
		expect(unitsPerPixel({ a: 0, b: 10 })).toBeCloseTo(0.1);
	});
});
