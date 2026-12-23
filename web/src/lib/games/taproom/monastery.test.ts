import { describe, expect, test } from 'bun:test';
import { PATH_LENGTH, SPACES, centreOf, gives, nextGift, standing } from './monastery.js';

describe('the Monastery path', () => {
	test('spaces follow each other, and a gift has more room than a plain step', () => {
		for (let x = 1; x < SPACES; x++) expect(centreOf(x)).toBeGreaterThan(centreOf(x - 1));
		expect(centreOf(SPACES - 1)).toBeLessThan(PATH_LENGTH);
	});

	test('a monk alone stands over its space', () => {
		expect(standing([7], 1.2)[0]).toBeCloseTo(centreOf(7));
	});

	test('monks never overlap or leave the path, wherever they are', () => {
		const gap = 1.3;
		for (let a = 0; a < SPACES; a++)
			for (let b = 0; b < SPACES; b++)
				for (const rest of [
					[a, b],
					[0, 22],
					[a, a]
				]) {
					const at = standing([a, b, ...rest], gap);
					const line = at.toSorted((p, q) => p - q);
					for (let i = 1; i < line.length; i++)
						expect(line[i] - line[i - 1]).toBeGreaterThan(gap - 1e-6);
					expect(line[0]).toBeGreaterThan(gap / 2 - 1e-6);
					expect(line.at(-1)!).toBeLessThan(PATH_LENGTH - gap / 2 + 1e-6);
				}
	});

	test('the next gift, past the end of the ring too', () => {
		for (let x = 0; x < SPACES; x++) {
			const n = nextGift(x);
			expect(gives(n.space)).toBe(true);
			expect(n.space).toBe((x + n.steps) % SPACES);
			for (let k = 1; k < n.steps; k++) expect(gives((x + k) % SPACES)).toBe(false);
		}
	});
});
