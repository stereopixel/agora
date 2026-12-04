import { describe, expect, test } from 'bun:test';
import { insideHex, overlap, slots, type Contents, type ItemKind } from './board-layout.js';

const KINDS: ItemKind[] = ['mine', 'farm', 'port'];

/** Every mix of 0–3 tiles and 0–3 items. */
function everyMix(): Contents[] {
	const out: Contents[] = [];
	for (let tiles = 0; tiles <= 3; tiles++)
		for (let n = 0; n <= 3; n++)
			out.push({ tiles, items: KINDS.slice(0, n).map((kind, of) => ({ kind, of })) });
	return out;
}

describe('slots', () => {
	test('nothing on a hex overlaps and everything stays inside it, in every mix', () => {
		for (const c of everyMix()) {
			const sl = slots(c);
			const all = [...sl.tiles, ...sl.items];
			expect(sl.tiles.length).toBe(c.tiles);
			expect(sl.items.length).toBe(c.items.length);
			for (const b of all) {
				for (const [dx, dy] of [
					[-1, -1],
					[1, -1],
					[-1, 1],
					[1, 1]
				])
					expect(insideHex(b.x + (dx * b.s) / 2, b.y + (dy * b.s) / 2), JSON.stringify(c)).toBe(
						true
					);
			}
			for (let i = 0; i < all.length; i++)
				for (let j = i + 1; j < all.length; j++)
					expect(overlap(all[i], all[j]), `${JSON.stringify(c)} ${i}/${j}`).toBe(false);
		}
	});

	test('a lone thing is big and centred; sharing shrinks it', () => {
		expect(slots({ tiles: 1, items: [] }).tiles[0]).toEqual({ x: 0, y: 0, s: 0.8 });
		const shared = slots({ tiles: 1, items: [{ kind: 'farm', of: 0 }] });
		expect(shared.tiles[0].s).toBeLessThan(0.8);
		expect(shared.items[0].y).toBeGreaterThan(shared.tiles[0].y);
	});

	test('more than three tiles still draw three (the rest are listed in the hex tip)', () => {
		expect(slots({ tiles: 5, items: [] }).tiles.length).toBe(3);
	});
});
