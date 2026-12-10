import { describe, expect, test } from 'bun:test';
import type { Event, Piece } from '#lib/engine/marchwall.js';
import { anchor, beats, countsDown, finalPoints } from './beats.js';
import { lastDone, logLine, newsItem } from './news.js';
import { MARCHWALL_SOUNDS } from './sound-ids.js';
import { beatCue, endCue } from './sounds.js';

const who = (seat: number) => `Seat ${seat}`;
const scored: Event = {
	kind: 'scored',
	feature: 'town',
	members: [
		{ tile: 0, piece: { town: 0 } },
		{ tile: 1, piece: { town: 0 } }
	],
	points: 4,
	seats: [0, 1],
	returned: [],
	last: false
};

describe('news and the log', () => {
	test('a shared scoring names both and gives a line each', () => {
		expect(logLine(scored, { who })).toBe('Seat 0 and Seat 1 scored 4 each for a town of 2 tiles.');
		expect(newsItem(scored, { who })?.lines.map((l) => [l.seat, l.parts[0].n])).toEqual([
			[0, 4],
			[1, 4]
		]);
	});

	test('a scoring that pays no one is logged but not kept', () => {
		const free: Event = { ...scored, seats: [] };
		expect(logLine(free, { who })).toBe('a town of 2 tiles closed with no one on it.');
		expect(newsItem(free, { who })).toBeNull();
	});
});

describe('lastDone', () => {
	const placed: Event = { kind: 'placed', seat: 1, x: 1, y: 0, tile: 0, rot: 0 };
	const sent: Event = { kind: 'deployed', seat: 1, tile: 1, piece: 'priory' };
	test('the latest thing a seat did, a scoring that paid them first', () => {
		expect(lastDone([placed, sent, scored], 1)).toBe('Scored 4 for a town');
		expect(lastDone([placed, sent], 1)).toBe('Sent a monk out');
		expect(lastDone([placed], 1)).toBe('Laid a tile');
	});
	test("another seat's moves and scorings that paid others are not theirs", () => {
		expect(lastDone([placed, { ...scored, seats: [0] }], 2)).toBeNull();
		expect(lastDone([placed, { ...scored, seats: [0] }], 1)).toBe('Laid a tile');
	});
});

describe('beats and sounds', () => {
	test('events become beats in order; the final count is tracked', () => {
		const list = beats([
			{ kind: 'placed', seat: 0, x: 1, y: 0, tile: 0, rot: 0 },
			{ ...scored, last: true },
			{ kind: 'finished' }
		]);
		expect(list.map((b) => b.kind)).toEqual(['land', 'score']);
		expect(countsDown(list)).toBe(1);
	});

	test('points float from one of the feature’s own spots', () => {
		const board = [
			{ x: 0, y: 0, tile: 0, rot: 0 },
			{ x: 1, y: 0, tile: 0, rot: 2 }
		];
		const [x] = anchor(board, (scored as Extract<Event, { kind: 'scored' }>).members);
		expect(x).toBeGreaterThan(0);
		expect(x).toBeLessThan(200);
	});

	test('yours is full and centred, a scoring sounds its feature, one nobody takes is silent', () => {
		expect(beatCue({ kind: 'send', seat: 0, tile: 0, piece: 'priory', stays: true }, 0, 3)).toEqual(
			{ id: 'marchwall.follower', gain: 1, pan: 0 }
		);
		const score = { kind: 'score' as const, points: 4, members: [], returned: [], last: false };
		expect(beatCue({ ...score, feature: 'town', seats: [2] }, 0, 3)?.id).toBe('marchwall.town');
		expect(beatCue({ ...score, feature: 'town', seats: [2] }, 0, 3)?.gain).toBeLessThan(1);
		expect(beatCue({ ...score, feature: 'field', seats: [] }, 0, 3)).toBeNull();
	});

	test('every beat sounds from the marchwall pack', () => {
		const ids = new Set<string>(MARCHWALL_SOUNDS);
		const all: Parameters<typeof beatCue>[0][] = [
			{ kind: 'land', seat: 1, x: 0, y: 0 },
			{ kind: 'send', seat: 1, tile: 0, piece: 'priory', stays: true },
			{ kind: 'discard', seat: 1, tile: 0 },
			...(['town', 'road', 'priory', 'field'] as const).map((feature) => ({
				kind: 'score' as const,
				feature,
				seats: [1],
				points: 1,
				members: [],
				returned: [],
				last: false
			}))
		];
		for (const b of all) expect(ids.has(beatCue(b, 0, 3)?.id ?? '')).toBe(true);
		expect(endCue([{ seat: 0, score: 9, rank: 1 }], 0).id).toBe('ui.win');
		expect(endCue([{ seat: 0, score: 9, rank: 2 }], 0).id).toBe('ui.lose');
	});
});

describe('what the followers earned at the end', () => {
	const fin = (seats: number[], points: number): Event => ({
		kind: 'scored',
		feature: 'road',
		members: [
			{ tile: 3, piece: { road: 0 } },
			{ tile: 4, piece: { road: 0 } }
		],
		points,
		seats,
		returned: [],
		last: true
	});
	const on = (seat: number, tile: number, piece: Piece) => ({ seat, tile, piece });

	test('a winner gets the points, the loser of a shared feature and a lone herder get 0', () => {
		const got = finalPoints(
			[fin([0], 5)],
			[on(0, 3, { road: 0 }), on(1, 4, { road: 0 }), on(2, 9, { meadow: 0 })]
		);
		expect(got.get('3:road0')).toMatchObject({ points: 5, won: true });
		expect([...got.values()].map((e) => e.points)).toEqual([5, 0, 0]);
		expect(got.get('9:meadow0')?.won).toBe(false);
	});

	test('a tie pays both, scorings during play are not counted', () => {
		const both = finalPoints([fin([0, 1], 4)], [on(0, 3, { road: 0 }), on(1, 4, { road: 0 })]);
		expect([...both.values()].map((e) => e.points)).toEqual([4, 4]);
		const during = { ...fin([0], 7), last: false } as Event;
		expect(finalPoints([during], [on(0, 3, { road: 0 })]).get('3:road0')?.points).toBe(0);
	});
});
