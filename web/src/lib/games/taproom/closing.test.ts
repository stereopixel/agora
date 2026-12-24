import { describe, expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { Step } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/taproom.js';
import { cardsOf, closing, piles, pointsOn, type CountScene } from './closing.js';
import { seatedOf } from './data.js';
import { pointsOf } from './mat.js';
import { storyFor } from './story.js';

const over = () =>
	structuredClone((views.finished as unknown as { public: PublicView }).public) as PublicView;
const t = { me: 0, who: (s: number) => ['You', 'Ada', 'Basil', 'Cleo'][s], root: '/art' };
const scenes = (s: Step) =>
	s.parts.flatMap((p) => (p.kind === 'board' ? [p.data as CountScene] : []));

describe('the final count', () => {
	test('a kind at a time, everyone at once, then the winner; about 11 seconds', () => {
		const steps = closing(over(), t);
		expect(steps.map((s) => s.title)).toEqual([
			'Nobles',
			'Guests',
			'Tavern cards',
			'Basil wins with 94'
		]);
		for (const s of steps) expect(s.title.length).toBeLessThanOrEqual(34);
		for (const s of steps.slice(0, 3)) expect(scenes(s)[0].rows).toHaveLength(3);
		const ms = steps.reduce((a, s) => a + s.ms, 0);
		expect(ms).toBeGreaterThan(10_000);
		expect(ms).toBeLessThan(12_000);
	});

	test('the cards shown are worth what is counted, and it adds up to the engine’s totals', () => {
		const now = over();
		const steps = closing(now, t).slice(0, 3);
		const sum = now.players.map(() => 0);
		for (const s of steps) {
			const [before, after] = scenes(s);
			expect([before.counted, after.counted]).toEqual([false, true]);
			for (const r of after.rows) {
				expect(r.before).toBe(sum[r.seat]);
				sum[r.seat] += r.cards.reduce((a, f) => a + pointsOn(f), 0);
				expect(r.after).toBe(sum[r.seat]);
			}
		}
		expect(sum).toEqual(now.players.map((p) => p.score!));
		expect(sum).toEqual(now.players.map((p) => pointsOf(p.worth)));
	});

	test('every card is counted but the Regulars, worth nothing', () => {
		const now = over();
		now.players.forEach((p, s) => {
			const shown = (['nobles', 'guests', 'staff'] as const).flatMap((k) => cardsOf(now, s, k));
			const regulars = now.tally!.cards[s].filter((f) => seatedOf(f)?.type === 'regular').length;
			expect(shown).toHaveLength(p.deck + p.discard - regulars);
		});
	});

	test('last the rows stand in their final order, each with what every kind brought', () => {
		const now = over();
		const [last] = scenes(closing(now, t).at(-1)!);
		expect(last.rows.map((r) => r.seat)).toEqual([2, 0, 1]);
		expect(last.won).toEqual([2]);
		for (const r of last.rows) expect(r.list.reduce((a, l) => a + l.points, 0)).toBe(r.after);
	});

	test('a tie on points says what broke it; a shared win names both', () => {
		const now = over();
		now.players[1].worth.nobles += 18;
		now.outcome = [
			{ seat: 1, rank: 1, score: 94 },
			{ seat: 2, rank: 2, score: 94 },
			{ seat: 0, rank: 3, score: 76 }
		];
		expect(closing(now, t).at(-1)).toMatchObject({
			title: 'Ada wins with 94',
			sub: 'The tie goes to the most Thalers and Beer.'
		});
		now.outcome[1].rank = 1;
		expect(closing(now, t).at(-1)!.title).toBe('Ada and Basil share the win');
	});

	test('it follows the last evening’s story, once', () => {
		const now = over();
		const was: PublicView = { ...over(), phase: 'scoring', outcome: null, tally: null };
		expect(storyFor(was, now, t)!.steps).toHaveLength(4);
		expect(storyFor(now, over(), t)).toBeNull();
	});
});

test('a very big deck stacks equal cards, and loses none', () => {
	const cards = [5, 5, 5, 3, 3, 2];
	expect(piles(cards, false)).toHaveLength(6);
	expect(piles(cards, true)).toEqual([
		{ face: 5, n: 3 },
		{ face: 3, n: 2 },
		{ face: 2, n: 1 }
	]);
});
