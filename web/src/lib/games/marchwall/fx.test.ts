import { describe, expect, test } from 'bun:test';
import type { Member } from '#lib/engine/marchwall.js';
import { FX } from '#lib/fx/fx.js';
import { burstSpots, liftAt, type Beat } from './beats.js';
import { burstAt, cellAt, DRAWN, fxFor, homeAt } from './fx.js';
import { TILE } from './px.js';

const town = (tile: number): Member => ({ tile, piece: { town: 0 } });
const score = (o: Partial<Extract<Beat, { kind: 'score' }>> = {}): Beat => ({
	kind: 'score',
	feature: 'town',
	seats: [1],
	points: 8,
	members: [town(0), town(1), town(1), town(2)],
	returned: [{ seat: 1, tile: 2, piece: { town: 0 } }],
	last: false,
	...o
});

describe('fxFor', () => {
	test('a tile settles in a little dust along its own edges', () => {
		expect(fxFor({ kind: 'land', seat: 0, x: 2, y: -1 })).toEqual([
			{ id: 'settle', at: cellAt(2, -1), opts: { w: TILE } }
		]);
	});

	test('a follower sent out has no pixel effect, so it never looks like a tile set down', () => {
		const send = { kind: 'send', seat: 0, tile: 3, piece: 'priory' } as const;
		expect(fxFor({ ...send, stays: true })).toEqual([]);
		expect(fxFor({ ...send, stays: false })).toEqual([]);
	});

	test('a scoring bursts once per tile, then its followers go home in smoke as they lift off', () => {
		const calls = fxFor(score());
		expect(calls.map((c) => [c.id, c.at])).toEqual([
			['burst', burstAt(0)],
			['burst', burstAt(1)],
			['burst', burstAt(2)],
			['poof', homeAt(0)]
		]);
		const delays = calls.map((c) => c.delay ?? 0);
		// the bursts come at once with the beat, close together
		expect(delays[0]).toBe(0);
		expect(delays[2]).toBeLessThan(200);
		// the smoke on the one clock the board's followers lift off by (`Floats`)
		expect(delays[3]).toBe(liftAt(1));
		expect(calls.at(-1)?.seat).toBe(1);
	});

	test('a big feature bursts on four tiles at most; one that pays no one does not burst', () => {
		const big = score({ members: [0, 1, 2, 3, 4, 5, 6].map(town), returned: [] });
		expect(fxFor(big)).toHaveLength(4);
		expect(fxFor(score({ seats: [] }))).toEqual([]);
	});

	test('a tile that fits nowhere goes up in smoke from the drawn tile', () => {
		expect(fxFor({ kind: 'discard', seat: 2, tile: 5 })).toEqual([
			{ id: 'poof', at: DRAWN, delay: 60, seat: 2 }
		]);
	});

	test('the bursts spread over the feature, the middle first, one a tile', () => {
		// a straight town of 7 tiles in a row, west to east
		const board = [0, 1, 2, 3, 4, 5, 6].map((x) => ({ x, y: 0, tile: 3, rot: 0 }));
		const members = [0, 1, 2, 3, 4, 5, 6].flatMap((t) => [town(t), town(t)]);
		const spots = burstSpots(board, members);
		expect(spots).toHaveLength(4);
		const cols = spots.map((p) => Math.floor(p[0] / 100));
		expect(cols[0]).toBe(3);
		// then the two ends, then between: never two on one tile
		expect(new Set(cols).size).toBe(4);
		expect(cols.slice(1, 3).sort()).toEqual([0, 6]);
	});

	test('only effects the shared registry has', () => {
		for (const c of fxFor(score())) expect(FX[c.id]).toBeDefined();
	});
});
