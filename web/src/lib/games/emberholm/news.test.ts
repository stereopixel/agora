import { describe, expect, test } from 'bun:test';
import type { Event, PublicView } from '#lib/engine/emberholm.js';
import { newsOf, type NewsCtx } from './news.js';

const Z = [0, 0, 0, 0, 0, 0, 0, 0];
const c = (...n: number[]) => [...n, ...Z].slice(0, 8);
const ctx: NewsCtx = {
	me: 0,
	who: (s) => (s === 0 ? 'You' : `P${s}`),
	look: (p) => ({ color: 'c', label: 'good' in p ? `${p.n} of ${p.good}` : p.card }),
	text: (e) => `<${e.type}>`
};
const table = (strength: number[] = [0, 0, 0]) =>
	({
		seats: 3,
		players: [0, 1, 2].map(() => ({ cards: 5 })),
		buildings: [null, { owner: 1, city: true }, { owner: 2, city: true }],
		ashfleet: { metropolises: [null, null, null], players: strength.map((s) => ({ strength: s })) }
	}) as unknown as PublicView;
const news = (events: Event[], strength?: number[]) =>
	newsOf(events, table(strength), table(strength), ctx);

describe('Emberholm news', () => {
	test('production: who rolled what, who got what, and what the bank ran out of', () => {
		const [made, ...rest] = news([
			{ type: 'rolled', seat: 1, dice: [3, 5] },
			{ type: 'produced', gains: [[0, c(2)]], from: [{ hex: 4, seat: 0, counts: c(2) }] },
			{ type: 'shortage', resource: 4 }
		]);
		expect(rest).toEqual([]);
		expect(made?.title).toBe('P1 rolled 8');
		expect(made?.note).toMatch(/^The bank is out of /);
		expect(made?.lines).toEqual([
			{ seat: 0, who: 'You', parts: [{ n: 2, color: 'c', label: '2 of 0' }] }
		]);
	});

	test('production seen without its roll still has a title', () => {
		const [made] = news([
			{ type: 'produced', gains: [[2, c(1)]], from: [{ hex: 4, seat: 2, counts: c(1) }] }
		]);
		expect(made?.title).toBe('Resources handed out');
	});

	test('cards changing hands are worded as the log words them', () => {
		const [trade] = news([{ type: 'traded', from: 1, to: 2, gave: c(1), got: c(0, 2) }]);
		expect(trade?.title).toBe('<traded>');
		expect(trade?.lines.map((l) => l.who)).toEqual(['P1', 'P2']);
	});

	test('a stolen card stays face down to everyone else', () => {
		const [theft] = news([{ type: 'took', seat: 1, from: 2, got: true }]);
		expect(theft?.lines.flatMap((l) => l.parts.map((p) => p.label))).toEqual(['hidden', 'hidden']);
	});

	test("one 7's discards are one entry", () => {
		const [out, ...rest] = news([
			{ type: 'discarded', seat: 1, cards: c(1) },
			{ type: 'discarded', seat: 2, cards: c(0, 1) }
		]);
		expect(rest).toEqual([]);
		expect(out?.title).toBe('Cards discarded for the 7');
	});

	test('the fleet landing: who loses a city, or who tied for strongest', () => {
		const attack = (held: boolean): Event => ({
			type: 'ash',
			event: { type: 'attack', fleet: 5, island: 3, held }
		});
		expect(news([attack(false)])).toEqual([
			{ title: '<ash>', note: 'Losing a city: P1, P2.', lines: [] }
		]);
		expect(news([attack(true)], [2, 0, 2])).toEqual([
			{ title: '<ash>', note: 'Strongest, tied: You, P2. Each draws a card.', lines: [] }
		]);
		expect(news([{ type: 'ash', event: { type: 'pillaged', seat: 0, at: 3 } }])).toHaveLength(1);
	});
});
