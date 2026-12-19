import { describe, expect, test } from 'bun:test';
import { cuesFor, type Heard } from './sounds.js';

const player = () => ({
	upgraded: Array(9).fill(false) as boolean[],
	storedThalers: 0,
	storedBeer: 0,
	monastery: 0,
	counterGuests: 1,
	tables: [],
	tableCapacity: 3,
	drawn: [0, 0, 0, 0, 0] as [number, number, number, number, number],
	draw: 'done' as const,
	dice: [{ id: 0, value: 3, white: true, at: null }],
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

const heard = (over: Partial<Heard> = {}): Heard => ({
	turn: 1,
	phase: 'serve',
	serving: 0,
	players: [player(), player()],
	outcome: null,
	...over
});

describe('taproom sounds', () => {
	test('first view is silent', () => {
		expect(cuesFor(null, heard(), 0)).toEqual([]);
	});

	test('outcome plays win or lose', () => {
		const a = heard();
		const b = heard({
			outcome: [
				{ seat: 0, rank: 1, score: 62 },
				{ seat: 1, rank: 2, score: 48 }
			]
		});
		expect(cuesFor(a, b, 0)).toEqual([{ id: 'ui.win' }]);
		expect(cuesFor(a, b, 1)).toEqual([{ id: 'ui.lose' }]);
	});

	test('die placement and coin earnings produce cues', () => {
		const a = heard({ phase: 'plan' });
		const b = heard({ phase: 'plan' });
		b.players[0].dice[0].at = { type: 'cashbox' };
		expect(cuesFor(a, b, 0).map((c) => c.id)).toEqual(['piece.place']);
	});
});
