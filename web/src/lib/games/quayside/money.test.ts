import { describe, expect, test } from 'bun:test';
import views from '#lib/design/quayside-views.json';
import type { PublicView } from '#lib/engine/quayside.js';
import { moneyByYear, moneyTrend, yearRows } from './money.js';

describe('moneyByYear', () => {
	// a real game, to its end (`quayside-views.json`, made by the engine)
	const pub = views.finished.public as unknown as PublicView;
	const by = moneyByYear(pub);

	test('a point for the start and one per year, ending at the money now', () => {
		for (const [seat, points] of by.entries()) {
			expect(points).toHaveLength(pub.history.length + 1);
			expect(points.at(-1)).toBe(pub.money[seat]);
		}
	});

	test('every deal and income accounted for: everyone started with the same money (R2)', () => {
		const starts = new Set(by.map((p) => p[0]));
		expect(starts.size).toBe(1);
		expect([...starts][0]).toBe(50_000);
	});

	test('a deal moves money between its two seats in its year', () => {
		const offer = {
			id: 1,
			from: 0,
			to: 1,
			give: { lots: [], tiles: [], money: 30_000, trades: [] },
			take: { lots: [3], tiles: [], money: 0, trades: [] },
			takers: [],
			declined: []
		};
		const p = moneyByYear({
			money: [70_000, 110_000],
			history: [
				[10_000, 10_000],
				[40_000, 20_000]
			],
			deals: [{ year: 1, offer }]
		});
		expect(p).toEqual([
			[50_000, 60_000, 70_000],
			[50_000, 60_000, 110_000]
		]);
	});
});

describe('the results', () => {
	const pub = { money: [130, 90], history: [[30, 10]], deals: [] };
	test('a row per year, and money from the start', () => {
		expect(yearRows(pub)).toEqual([{ label: '1', points: [30, 10] }]);
		const t = moneyTrend(pub);
		expect(t.labels).toEqual(['Start', '1']);
		expect(t.values).toEqual([
			[100, 130],
			[80, 90]
		]);
		expect(t.more[0].values).toEqual([[30], [10]]);
		expect(t.format(2_000_000)).toBe('2M');
	});
});
