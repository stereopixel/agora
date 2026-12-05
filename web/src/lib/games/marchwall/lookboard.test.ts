import { describe, expect, test } from 'bun:test';
import { kindAt, randomBoard } from './lookboard.js';

describe('look boards', () => {
	test('fill every space with edges that match', () => {
		for (let seed = 0; seed < 20; seed++) {
			const board = randomBoard(seed, 6, 6);
			expect(board.length).toBe(36);
			const at = new Map(board.map((p) => [`${p.x},${p.y}`, p]));
			for (const p of board) {
				const east = at.get(`${p.x + 1},${p.y}`);
				if (east) expect(kindAt(p.tile, p.rot, 1)).toBe(kindAt(east.tile, east.rot, 3));
			}
		}
	});
});
