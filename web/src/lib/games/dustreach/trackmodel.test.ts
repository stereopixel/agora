import { describe, expect, test } from 'bun:test';
import { cells, discs } from './trackmodel.js';

const R = { trackEnd: 53, sleeperStart: 22 };

describe('the day strip', () => {
	test('54 cells from dawn to night; the zone starts at the Sleepers; lit spaces are even from 24', () => {
		const cs = cells(R);
		expect(cs.length).toBe(54);
		expect(cs[0].t).toBe(0);
		expect(cs[53].t).toBe(1);
		expect(cs.filter((c) => c.zone).length).toBe(32);
		expect(cs.filter((c) => c.lit).map((c) => c.i)).toEqual(
			Array.from({ length: 15 }, (_, k) => 24 + 2 * k)
		);
		expect(cs.filter((c) => c.label).map((c) => c.i)).toEqual([
			0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 53
		]);
	});

	test('discs on one space stack, the seat to act nearest the strip', () => {
		const ds = discs({ pos: [4, 4, 9, 4], old: 22, turn: 3 }, R);
		const at4 = ds.filter((d) => d.cell === 4).sort((a, b) => a.level - b.level);
		expect(at4.map((d) => d.seat)).toEqual([3, 0, 1]);
		expect(ds.find((d) => d.seat === 2)?.level).toBe(0);
		expect(ds.filter((d) => d.active).map((d) => d.seat)).toEqual([3]);
	});

	test('a disc past the end stands on the last space', () => {
		expect(discs({ pos: [60], old: 22, turn: null }, R)[0].cell).toBe(53);
	});
});
