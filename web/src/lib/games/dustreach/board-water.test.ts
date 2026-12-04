import { describe, expect, test } from 'bun:test';
import { CELLS } from './data.js';
import { waterAround } from './board-water.js';

describe('Port bays', () => {
	const water = waterAround(CELLS);
	const ports = CELLS.filter((c) => c.portSite);

	test('water lies off the island, one hex from a port site', () => {
		const land = new Set(CELLS.map((c) => `${c.q},${c.r}`));
		for (const w of water) {
			expect(land.has(`${w.q},${w.r}`)).toBe(false);
			for (const i of w.of) {
				const c = CELLS[i];
				const d = Math.hypot(c.x - w.x, c.y - w.y);
				expect(d).toBeCloseTo(Math.sqrt(3), 5);
			}
		}
	});

	test('every port site is wet on all its sides with no land neighbour, and only those', () => {
		expect(ports.length).toBe(7);
		for (const p of ports) {
			const sides = water.filter((w) => w.of.includes(p.index)).length;
			expect(sides).toBe(6 - p.neighbours.length);
			expect(sides).toBeGreaterThanOrEqual(2);
		}
	});

	test('only port sites get water', () => {
		for (const w of water) for (const i of w.of) expect(CELLS[i].portSite).toBe(true);
	});
});
