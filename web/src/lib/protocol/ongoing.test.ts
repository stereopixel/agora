import { describe, expect, test } from 'bun:test';
import { ongoingSeats } from './ongoing.js';
import type { SeatRecord } from './store.js';

const NOW = 1_000_000_000;
const record = (code: string, extra: Partial<SeatRecord> = {}): SeatRecord => ({
	code,
	game: 'quayside',
	setup: { room: 'r', seats: 4, config: {} },
	seat: 0,
	secret: '',
	clientId: 'c',
	epoch: 0,
	hostSeat: 0,
	players: [],
	updated: NOW,
	over: false,
	...extra
});

describe('ongoing seats', () => {
	test('offers unfinished games from the last day', () => {
		const all = [
			record('AAAAA'),
			record('BBBBB', { over: true }),
			record('CCCCC', { updated: NOW - 25 * 3600 * 1000 })
		];
		expect(ongoingSeats(all, NOW)).toEqual([{ code: 'AAAAA', game: 'quayside', practice: false }]);
	});

	test('a practice table is offered as one', () => {
		expect(ongoingSeats([record('AAAAA', { practice: true })], NOW)[0]?.practice).toBe(true);
	});
});
