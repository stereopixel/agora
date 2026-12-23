import { describe, expect, test } from 'bun:test';
import type { Event, Piece } from '#lib/engine/marchwall.js';
import { finalPoints } from './final.js';
import { logEntries, logLine, newsItem } from './news.js';

const who = (seat: number) => ['You', 'Ada', 'Basil'][seat];
const scored: Event = {
	kind: 'scored',
	feature: 'town',
	members: [
		{ tile: 0, piece: { town: 0 } },
		{ tile: 1, piece: { town: 0 } }
	],
	points: 4,
	seats: [1, 0],
	returned: [],
	last: false
};

describe('news and the log', () => {
	test('a shared scoring names both and gives a line each', () => {
		expect(logLine(scored, who)).toBe('Ada and you scored 4 each for a town of 2 tiles.');
		expect(newsItem(scored, who)?.lines.map((l) => [l.seat, l.parts[0].n])).toEqual([
			[1, 4],
			[0, 4]
		]);
	});
	test('a scoring that pays no one is logged but not kept', () => {
		const free: Event = { ...scored, seats: [] };
		expect(logLine(free, who)).toBe('A town of 2 tiles finished with no one on it.');
		expect(newsItem(free, who)).toBeNull();
	});
	test('each turn is headed once by who played it', () => {
		const laid = (seat: number): Event => ({ kind: 'placed', seat, x: 0, y: 0, tile: 0, rot: 0 });
		const heads = logEntries([
			{ kind: 'discarded', seat: 1, tile: 3 },
			laid(1),
			scored,
			laid(2)
		]).flatMap((e) => (e.type === 'turn' ? [e.seat] : []));
		expect(heads).toEqual([1, 2]);
	});
});

describe('what the followers earned at the end', () => {
	const fin = (seats: number[], points: number, tile: number, last = true): Event => ({
		kind: 'scored',
		feature: 'road',
		members: [{ tile, piece: { road: 0 } }],
		points,
		seats,
		returned: [],
		last
	});
	const on = (seat: number, tile: number, piece: Piece) => ({ seat, tile, piece });
	test('a winner gets the points; one on nothing that paid, or paid during play, gets 0', () => {
		const out = finalPoints(
			[fin([0], 5, 3), fin([1], 9, 7, false)],
			[on(0, 3, { road: 0 }), on(2, 4, { road: 0 }), on(1, 7, { road: 0 })]
		);
		expect([...out.values()]).toEqual([5, 0, 0]);
	});

	test('two of yours on one feature are paid once, so one is numbered', () => {
		const both = [3, 4].map((tile) => ({ tile, piece: { road: 0 } }));
		const two = finalPoints(
			[{ ...fin([0], 5, 3), members: both } as Event],
			[on(0, 3, { road: 0 }), on(0, 4, { road: 0 })]
		);
		expect([...two]).toEqual([['3:road0', 5]]);
	});
});
