import { describe, expect, test } from 'bun:test';
import views from '#lib/design/colossi-views.json';
import type { PublicView } from '#lib/engine/colossi.js';
import {
	beyond,
	building,
	FAMILIES,
	cheapFrom,
	leadsTo,
	leftOf,
	ownOnly,
	rightOf,
	RULES,
	slug,
	standing,
	tally
} from './data.js';
import { densityFor } from './density.js';
import { headline, hint, phaseText, type Ctx } from './status.js';
import { breakdownOf, trendOf } from './trend.js';
import { besideMarks, effectText, payText, POWERS, priceText, whyNot } from './words.js';

const all = views as unknown as Record<string, { public: PublicView }>;

describe('words', () => {
	const effects = [
		...RULES.buildings.flatMap((b) => b.effects),
		...RULES.monuments.flatMap((m) => m.sides.flat().flatMap((s) => s.effects))
	];
	test('every effect says what it does in a sentence', () => {
		for (const e of effects) {
			expect(effectText(e)).toMatch(/\.$/);
			const says = besideMarks(e);
			expect(says.noun || says.line).toBeTruthy();
		}
	});
	test('a stage’s power is told, never only named', () => {
		for (const text of Object.values(POWERS)) expect(text.length).toBeGreaterThan(20);
	});
	test('prices and payments', () => {
		const tomb = RULES.buildings.find((b) => b.after)!;
		expect(priceText(tomb)).toContain(`free with ${tomb.after}`);
		const names = { left: 'Ada', right: 'Basil' };
		expect(payText({ left: 2, right: 4 }, names)).toBe('2 coins to Ada and 4 to Basil');
		expect(payText({ left: 0, right: 0 }, names)).toBe('From your own goods');
		const none = {
			others: [],
			chained: false,
			gift: false,
			twin: false,
			missing: [0, 0, 0, 0, 0, 0, 0]
		};
		expect(whyNot({ ...none, pays: [], short: 2 })).toBe('2 coins short');
		expect(whyNot({ ...none, pays: [], short: 0, missing: [1, 0, 0, 0, 0, 0, 0] })).toContain(
			'cedar'
		);
		expect(whyNot({ ...none, pays: [], short: 0, twin: true })).toContain('already');
	});
});

describe('the ring', () => {
	test('you, two neighbours and everyone else, once each', () => {
		for (let n = 3; n <= 7; n++)
			for (let me = 0; me < n; me++)
				expect([me, leftOf(me, n), rightOf(me, n), ...beyond(me, n)].sort()).toEqual([
					...Array(n).keys()
				]);
	});
	test('chains point both ways, and no two pictures share a name', () => {
		for (const b of RULES.buildings) if (b.after) expect(leadsTo(b.after)).toBeTruthy();
		expect(new Set(RULES.buildings.map((b) => slug(b.name))).size).toBe(RULES.buildings.length);
	});
});

describe('a city', () => {
	const cities = all.seven.public.cities;
	test('its goods are told apart: sold, and kept', () => {
		for (const c of cities) expect(ownOnly(c).length).toBe(c.makes.length - c.sells.length);
	});
	test('everything built stands, by family, and is counted', () => {
		for (const c of cities) {
			expect(standing(c).toSorted()).toEqual(c.built.toSorted());
			const kinds = standing(c).map((id) => FAMILIES.indexOf(building(id).family));
			expect(kinds).toEqual(kinds.toSorted());
			expect(tally(c).reduce((n, [, k]) => n + k, 0)).toBe(c.built.length);
		}
	});
	test('a discount shows on the side it is for', () => {
		const road = RULES.buildings.findIndex((b) =>
			b.effects.some((e) => e.type === 'discount' && e.side === 'left')
		);
		const c = { ...cities[0], built: [road], stages: 0 };
		expect(cheapFrom(c, 'left')).toBeGreaterThan(0);
		expect(cheapFrom(c, 'right')).toBe(0);
	});
	test('buildings take the roomiest look that fits', () => {
		expect(densityFor(8, 440, 260)).toBe('pictures');
		expect(densityFor(8, 440, 160)).toBe('names');
		expect(densityFor(9, 220, 150)).toBe('marks');
		expect(densityFor(20, 200, 90)).toBe('counts');
	});
});

describe('the bar', () => {
	const c: Ctx = {
		pub: all.first.public,
		mine: true,
		picked: false,
		sent: null,
		next: 'Ada',
		price: 'Free'
	};
	test('says what to do, and what waits', () => {
		expect(headline(c)).toBe('Pick a card');
		expect(hint(c)).toBe('The rest go to Ada.');
		expect(hint({ ...c, picked: true })).toBe('Free. The rest go to Ada.');
		expect(headline({ ...c, mine: false, sent: 'sell' })).toBe('You sell a card');
		expect(hint({ ...c, pub: all.lastPick.public })).toContain('last pick');
		expect(phaseText(all.first.public)).toBe('First age · card 1 of 6');
	});
});

describe('results', () => {
	const now = all.finished.public;
	test('the chart ends on the totals, and the columns add up to them', () => {
		const totals = now.finals.map((f) => f.total);
		expect(trendOf(now)!.values.map((v) => v.at(-1)!)).toEqual(totals);
		const rows = breakdownOf(now);
		expect(totals.map((_, s) => rows.reduce((n, r) => n + r.points[s], 0))).toEqual(totals);
	});
});
