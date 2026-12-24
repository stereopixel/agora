import { describe, expect, test } from 'bun:test';
import views from '#lib/design/hedgerow-views.json';
import type { Action, PrivateView, PublicView } from '#lib/engine/hedgerow.js';
import { bird, RULES } from './data.js';
import { marksFor, priceOf } from './marks.js';
import { eggsToPay, pays, waysToPay } from './pay.js';
import { placeOf, worth } from './survey.js';

const all = views as unknown as Record<
	string,
	{ public: PublicView; private: PrivateView; legal: Action[] }
>;
const marks = (state: string, picked: number | null = null, room = new Set<string>()) =>
	marksFor(all[state].legal, all[state].public.ask?.step ?? null, picked, room);

describe('hedgerow marks', () => {
	test('a turn: the habitats, and the birds you can pay for', () => {
		const m = marks('turn');
		expect(m.use.size).toBe(3);
		expect(m.hand.size).toBeGreaterThan(0);
		expect(m.spaces.size).toBe(0);
	});
	test('a bird picked: where it can live, and no habitat to use by mistake', () => {
		const [card] = marks('turn').hand;
		const m = marks('turn', card);
		expect(m.use.size).toBe(0);
		expect(m.spaces.size).toBeGreaterThan(0);
	});
	test('each question marks only its answers', () => {
		expect(marks('dice')).toMatchObject({ dice: true, deck: false });
		expect(marks('draw')).toMatchObject({ dice: false, deck: true });
		expect(marks('lay', null, new Set(['copse:0'])).spots).toEqual(new Set(['copse:0']));
		expect(marks('any').foods.size).toBeGreaterThan(0);
		expect(marks('copy').spots.size).toBeGreaterThan(0);
		expect(marks('study').choose.size).toBe(2);
		expect(marks('deal').choose.size).toBeGreaterThan(0);
		expect(marks('drop').hand.size).toBeGreaterThan(0);
		expect(priceOf(all.swap.public.ask!.step)).not.toBeNull();
	});
	test('nothing is marked while others act', () => {
		const m = marks('waiting');
		const sets = Object.values(m).filter((v) => v instanceof Set);
		expect(sets.every((s) => s.size === 0) && !m.dice && !m.deck).toBe(true);
	});
});

describe('paying for a bird', () => {
	test('every way pays, and each bird the engine lets you play has one', () => {
		for (const { public: pub, private: priv, legal } of Object.values(all)) {
			const purse = pub.players[priv.seat].food;
			for (const a of legal) {
				if (a.type !== 'play') continue;
				const ways = waysToPay(bird(a.bird), purse);
				expect(ways.length).toBeGreaterThan(0);
				for (const w of ways) expect(pays(bird(a.bird), w)).toBe(true);
				expect(pays(bird(a.bird), a.food)).toBe(true);
			}
		}
	});
	test('eggs come off the birds with the most', () => {
		const { rows } = all.finished.public.players[0];
		const most = Math.max(...rows.flat().map((p) => p.eggs));
		const [first] = eggsToPay(rows, 1)!;
		expect(rows[['copse', 'meadow', 'mere'].indexOf(first.habitat)][first.col].eggs).toBe(most);
		expect(eggsToPay([[], [], []], 1)).toBeNull();
	});
});

describe('surveys', () => {
	const s = { survey: 0, counts: [3, 5, 3, 0], points: null } as never;
	test('level players share the places; none of it gets none', () => {
		expect([0, 1, 2, 3].map((i) => placeOf([3, 5, 3, 0], i))).toEqual([2, 1, 2, 0]);
		const [, second, third = 0] = RULES.places[3];
		expect(worth(s, 3, 0, true)).toBe(Math.floor((second + third) / 2));
		expect(worth(s, 3, 3, true)).toBe(0);
	});
	test('or a point each, five at most', () => {
		expect(worth({ ...(s as object), counts: [7] } as never, 0, 0, false)).toBe(5);
	});
});
