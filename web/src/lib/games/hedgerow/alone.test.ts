import { describe, expect, test } from 'bun:test';
import views from '#lib/design/hedgerow-views.json';
import type { PublicView } from '#lib/engine/hedgerow.js';
import { duel } from './alone.js';
import { breakdownOf, trendOf } from './trend.js';

const pub = (views as unknown as Record<string, { public: PublicView }>).aloneFinished.public;
const theirs = pub.twitcher!.points;
/** You ending on so many points, with so much food left. */
const ended = (score: number, food: number, rank: number) =>
	duel(
		{ ...pub, finals: [{ ...pub.finals[0], total: score, food }] },
		{ seat: 0, name: 'Rita', score, rank, you: true },
		'face.webp'
	);

describe('results of a game alone', () => {
	test('a win: you first, the Twitcher second with their face', () => {
		const { headline, standings } = ended(theirs + 1, 0, 1);
		expect(headline).toBe('You beat the Twitcher!');
		expect(standings.map((s) => [s.seat, s.rank])).toEqual([
			[0, 1],
			[1, 2]
		]);
		expect(standings[1]).toMatchObject({ score: theirs, portrait: 'face.webp' });
	});
	test('a loss, by points or by food left, says so and puts them first', () => {
		for (const { headline, standings } of [ended(theirs - 1, 9, 2), ended(theirs, 1, 2)]) {
			expect(headline).toBe('The Twitcher wins');
			expect(standings.map((s) => [s.seat, s.rank])).toEqual([
				[1, 1],
				[0, 2]
			]);
		}
	});
	test('level on points: more food wins, as much food shares', () => {
		expect(ended(theirs, 3, 1).headline).toBe('You beat the Twitcher!');
		const { headline, standings } = ended(theirs, 2, 1);
		expect(headline).toBe('You and the Twitcher share the win');
		expect(standings.map((s) => s.rank)).toEqual([1, 1]);
	});
	test('the chart and the table of points end on both totals', () => {
		const totals = [pub.finals[0].total, theirs];
		expect(trendOf(pub)!.values.map((v) => v.at(-1)!)).toEqual(totals);
		const rows = breakdownOf(pub)!;
		expect(totals.map((_, s) => rows.reduce((n, r) => n + r.points[s], 0))).toEqual(totals);
	});
});
