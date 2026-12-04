import { describe, expect, test } from 'bun:test';
import { cellCentre, iso, PAWNS, SIZE, tileKind, TRACK, VIEW } from './board.js';

const inView = ([x, y]: readonly [number, number]) =>
	x >= VIEW.x && x <= VIEW.x + VIEW.width && y >= VIEW.y && y <= VIEW.y + VIEW.height;

describe('hero board', () => {
	test('the track goes once round the edge, each step to a neighbour', () => {
		expect(TRACK).toHaveLength(4 * (SIZE - 1));
		expect(new Set(TRACK.map(([u, v]) => `${u},${v}`)).size).toBe(TRACK.length);
		TRACK.forEach(([u, v], i) => {
			expect([0, SIZE - 1].includes(u) || [0, SIZE - 1].includes(v)).toBe(true);
			const [nu, nv] = TRACK[(i + 1) % TRACK.length];
			expect(Math.abs(nu - u) + Math.abs(nv - v)).toBe(1);
		});
	});

	test('the projection is symmetric about the middle', () => {
		expect(iso(0, 0)).toEqual([0, 0]);
		expect(iso(SIZE, 0)[0]).toBe(-iso(0, SIZE)[0]);
		expect(iso(SIZE, SIZE)[0]).toBe(0);
	});

	test('the whole board, and room for a pawn on it, is inside the view', () => {
		for (const u of [0, SIZE]) for (const v of [0, SIZE]) expect(inView(iso(u, v))).toBe(true);
		for (const cell of TRACK) {
			const [x, y] = cellCentre(cell);
			expect(inView([x, y - 60])).toBe(true);
		}
	});

	test('pawns stand on their own cells, listed back to front', () => {
		expect(new Set(PAWNS.map((p) => p.cell)).size).toBe(PAWNS.length);
		expect(new Set(PAWNS.map((p) => p.seat)).size).toBe(PAWNS.length);
		const depth = PAWNS.map((p) => cellCentre(TRACK[p.cell])[1]);
		expect(depth).toEqual([...depth].sort((a, b) => a - b));
	});

	test('one start, a corner at each other turn, and seat tiles between', () => {
		const kinds = TRACK.map((_, i) => tileKind(i));
		expect(kinds.filter((k) => k === 'start')).toHaveLength(1);
		expect(kinds.filter((k) => k === 'corner')).toHaveLength(3);
		expect(kinds).toContain('seat');
		expect(kinds).toContain('star');
	});
});
