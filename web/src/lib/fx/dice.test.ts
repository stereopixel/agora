import { describe, expect, test } from 'bun:test';
import { faceValues, meta, pose } from './effects/dice.js';

describe('the die', () => {
	test('the rolled value is on top, opposite faces sum to seven', () => {
		for (let v = 1; v <= 6; v++) {
			const f = faceValues(v, 'd6');
			expect(f[0]).toBe(v);
			expect(f[1]).toBe(7 - v);
			expect([...f].sort()).toEqual([1, 2, 3, 4, 5, 6]);
		}
	});

	test('a Briarwood die rolls 0 to 3, every value on it', () => {
		for (let v = 0; v <= 3; v++) {
			const f = faceValues(v, 'root');
			expect(f[0]).toBe(v);
			expect(new Set(f)).toEqual(new Set([0, 1, 2, 3]));
		}
	});

	test('it lands in place, square, and stays there', () => {
		const spin: [number, number, number] = [9.1, -4.2, 0.8];
		const rest = pose(meta.duration, spin);
		for (const k of ['x', 'y', 'ax', 'az', 'squash'] as const) expect(Math.abs(rest[k])).toBe(0);
		expect(rest.landed).toBe(true);
		expect(pose(0.9, spin)).toEqual(pose(1.1, spin));
	});

	test('it comes from above and to the side, and bounces', () => {
		const spin: [number, number, number] = [9, 4, 0];
		expect(pose(0, spin).y).toBeLessThan(-40);
		expect(pose(0, spin).x).toBeLessThan(-40);
		// back in the air between the first and second touch
		expect(pose(0.48, spin).y).toBeLessThan(-5);
	});
});
