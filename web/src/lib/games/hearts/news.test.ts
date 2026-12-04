import { describe, expect, test } from 'bun:test';
import type { PublicView } from '#lib/engine/hearts.js';
import { newsBetween } from './news.js';

const view = (over: object = {}) =>
	({
		handPoints: [0, 0, 0, 0],
		scores: [0, 0, 0, 0],
		history: [] as { points: number[]; moon: number | null; revoke: number | null }[],
		...over
	}) as unknown as PublicView;
const ctx = { who: (s: number) => ['You', 'Ada', 'Basil', 'Cleo'][s] };

describe('updates a Hearts player may keep', () => {
	test('nothing for the first view or a trick without points', () => {
		expect(newsBetween(null, view(), ctx)).toBeNull();
		expect(newsBetween(view(), view(), ctx)).toBeNull();
	});

	test('who took points in a trick', () => {
		const item = newsBetween(view(), view({ handPoints: [0, 13, 0, 0] }), ctx)!;
		expect(item.title).toBe('Ada took points');
		expect(item.lines.map((l) => [l.who, l.parts[0].text])).toEqual([['Ada', '13 points']]);
	});

	test('how a hand scored, the moon included', () => {
		const history = [{ points: [26, 26, 26, 0], moon: 3, revoke: null }];
		const item = newsBetween(view(), view({ history }), ctx)!;
		expect(item.title).toBe('Cleo shot the moon in hand 1');
		expect(item.lines.map((l) => l.who)).toEqual(['You', 'Ada', 'Basil']);
	});
});
