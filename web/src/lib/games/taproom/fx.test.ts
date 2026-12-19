import { describe, expect, test } from 'bun:test';
import { fxForDiff, seatAt, tableAt, tileAt, type FxView } from './fx.js';

const basePlayer = () => ({
	upgraded: Array(9).fill(false) as boolean[],
	storedThalers: 0,
	storedBeer: 0,
	monastery: 0,
	counterGuests: 1,
	tables: [],
	tableCapacity: 3,
	drawn: [0, 0, 0, 0, 0] as [number, number, number, number, number],
	draw: 'done' as const,
	dice: [{ id: 0, value: 4, white: true, at: null }],
	dishCap: 0,
	used: [],
	thalers: 0,
	beer: 0,
	bought: [false, false, false, false, false],
	recruited: false,
	denied: 0,
	deck: 6,
	discard: 0,
	score: null
});

const view = (over: Partial<FxView> = {}): FxView => ({
	turn: 2,
	phase: 'serve',
	serving: 0,
	players: [basePlayer(), basePlayer()],
	...over
});

describe('taproom fx', () => {
	test('reload or earlier turn plays nothing', () => {
		expect(fxForDiff(null, view(), 0)).toEqual([]);
		expect(fxForDiff(view({ turn: 3 }), view({ turn: 2 }), 0)).toEqual([]);
	});

	test('flipping a tile bursts on the tile and beams the seat panel', () => {
		const a = view();
		const b = view();
		b.players[0].upgraded[2] = true; // cashbox
		const calls = fxForDiff(a, b, 0);
		expect(calls.some((c) => c.id === 'burst' && c.at === tileAt('cashbox'))).toBe(true);
		expect(calls.some((c) => c.id === 'beam' && c.at === seatAt(0))).toBe(true);
	});

	test('placing a die settles on the target space', () => {
		const a = view({ phase: 'plan' });
		const b = view({ phase: 'plan' });
		b.players[0].dice[0].at = { type: 'table', index: 1 };
		const calls = fxForDiff(a, b, 0);
		expect(calls).toEqual([{ id: 'settle', at: tableAt(1), seat: undefined, delay: 0 }]);
	});

	test('monastery advance sparks on monk tile and seat panel', () => {
		const a = view();
		const b = view();
		b.players[0].monastery = 2;
		const calls = fxForDiff(a, b, 0);
		expect(calls.some((c) => c.at === tileAt('monk'))).toBe(true);
		expect(calls.some((c) => c.at === seatAt(0))).toBe(true);
	});
});
