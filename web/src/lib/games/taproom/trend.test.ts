import { expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { PublicView } from '#lib/engine/taproom.js';
import { breakdownOf, trendOf } from './trend.js';

const end = views.finished.public as unknown as PublicView;

test('the last evening is the final score, and the kinds add up to it', () => {
	const trend = trendOf(end)!;
	expect(trend.labels).toHaveLength(8);
	const rows = breakdownOf(end);
	end.players.forEach((p, s) => {
		expect(trend.values[s].at(-1)).toBe(p.score!);
		expect(rows.reduce((n, r) => n + r.points[s], 0)).toBe(p.score!);
	});
	expect(trend.more!.map((m) => m.short)).toEqual(['Thalers', 'Beer']);
});

test('no chart before the end', () => {
	expect(trendOf(views.plan.public as unknown as PublicView)).toBeNull();
});
