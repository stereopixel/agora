import { describe, expect, test } from 'bun:test';
import views from '#lib/design/marchwall-views.json' with { type: 'json' };
import { LAYOUTS, type Feature, type PublicView } from '#lib/engine/marchwall.js';
import { claimsOf, featureAt, hasMember, heldLine, leaders, names, pieceAt } from './features.js';
import { boardSpot, piecesOf, standOf } from './geometry.js';
import { breakdownOf, trendOf } from './trend.js';

const pub = views.waiting.public as unknown as PublicView;
const who = (s: number) => ['You', 'Ada', 'Basil'][s];

describe('who holds it', () => {
	test('the most followers, ties shared', () => {
		expect(leaders([1, 0, 1])).toEqual([1]);
		expect(leaders([1, 0])).toEqual([0, 1]);
		expect(heldLine([], 0, who)).toBe('No one holds it');
		expect(heldLine([0], 0, who)).toBe('You hold it');
		expect(heldLine([1, 0, 1], 0, who)).toBe('Ada holds it, 2 followers to your 1');
		expect(heldLine([1, 0], 0, who)).toBe('You and Ada share it');
		expect(names([1, 0], who)).toBe('Ada and you');
	});
});

describe('what lies under a tap', () => {
	test('each priory, town and road is found where its follower would stand, on every turn', () => {
		for (let layout = 0; layout < LAYOUTS.length; layout++)
			for (let rot = 0; rot < 4; rot++)
				for (const piece of piecesOf(layout, false)) {
					const hit = pieceAt(layout, rot, standOf(layout, rot, piece));
					expect({ layout, rot, piece, hit: hit !== null }).toEqual({
						layout,
						rot,
						piece,
						hit: true
					});
				}
	});
	test('a tap on a follower’s spot asks about a real feature; off the tiles, nothing', () => {
		let found = 0;
		for (const f of pub.followers) {
			const hit = featureAt(pub.features, pub.board, boardSpot(pub.board[f.tile], f.piece));
			if (hit && hasMember(hit, f)) found++;
		}
		expect(found).toBeGreaterThan(pub.followers.length * 0.6);
		expect(featureAt(pub.features, pub.board, [99_999, 0])).toBeNull();
	});
	test('your claims are the ones you stand on, richest first', () => {
		const mine = claimsOf(pub.features, 0);
		expect(mine.every((f: Feature) => f.holders.includes(0))).toBe(true);
		expect(mine.map((f) => f.points)).toEqual(mine.map((f) => f.points).sort((a, b) => b - a));
	});
});

describe('the results', () => {
	const end = views.finished.public as unknown as PublicView;
	test('the chart ends on the scores and the kinds add up to them', () => {
		const trend = trendOf(end)!;
		expect(trend.values.map((v) => v.at(-1)!)).toEqual(end.scores);
		expect(trend.values.every((v) => v.length === trend.labels.length)).toBe(true);
		const rows = breakdownOf(end);
		expect(end.scores.map((_, s) => rows.reduce((n, r) => n + r.points[s], 0))).toEqual(end.scores);
		expect(trendOf(pub)).toBeNull();
	});
});
