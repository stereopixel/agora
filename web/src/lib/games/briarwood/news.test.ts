import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/briarwood.js';
import { newsOf } from './news.js';

const ctx = { who: (s: number) => ['You', 'Ada'][s], text: (e: Event) => `<${e.type}>` };

describe('updates a Briarwood player may keep', () => {
	test('points and cards that changed hands, under what caused them', () => {
		const events = [
			{ type: 'scored', seat: 1, points: 2 },
			{ type: 'drew', seat: 0, count: 1 }
		] as Event[];
		const item = newsOf(events, 2, ctx)!;
		expect(item.title).toBe('<scored>');
		expect(item.lines.map((l) => [l.who, l.parts.map((p) => p.text)])).toEqual([
			['Ada', ['2 points']],
			['You', ['1 card']]
		]);
	});

	test('nothing new, or nothing that changed hands, is no news', () => {
		const events = [{ type: 'scored', seat: 1, points: 2 }] as Event[];
		expect(newsOf(events, 0, ctx)).toBeNull();
		expect(newsOf([{ type: 'turn', seat: 0 }] as Event[], 1, ctx)).toBeNull();
	});
});
