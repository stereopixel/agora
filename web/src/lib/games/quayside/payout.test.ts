import { describe, expect, test } from 'bun:test';
import views from '#lib/design/quayside-views.json';
import { othersFirst, type Part, type Step } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/quayside.js';
import { heldMoney, PAYOUT_MAX, payoutSteps, payRuns, type PayRun } from './payout.js';
import { plaquesFor } from './plaques.js';
import { TOWN_PORTRAIT, TOWN_WIDE } from './town.js';

const names = { me: 1, name: (s: number) => (s === 1 ? 'You' : ['Ada', '', 'Basil', 'Cleo'][s]) };
const b = (owner: number, trade: number, lots: number[], income: number) => ({
	owner,
	trade,
	lots,
	income
});
const town = {
	seats: 4,
	history: [[], []],
	businesses: [
		b(0, 1, [6], 10_000),
		b(0, 4, [4, 5], 20_000),
		b(0, 10, [1, 2, 3], 40_000),
		b(1, 5, [8, 9], 20_000),
		b(2, 2, [11], 10_000),
		b(2, 3, [13], 10_000)
	]
};
const was = { history: [[]] };
const steps = () => payoutSteps(was, town, othersFirst(4, 1), names);
const tags = (s: Step) => s.parts.flatMap((p) => (p.kind === 'tag' ? [p.text] : []));
const runOf = (s: Step) =>
	(s.parts.find((p) => p.kind === 'board') as Extract<Part, { kind: 'board' }>).data as PayRun;
const length = (all: Step[]) => all.reduce((sum, s) => sum + s.ms, 0);

describe("a year's income", () => {
	test('nothing pays on the first view, with no new year, or when the game went back', () => {
		expect(payRuns(null, town)).toEqual([]);
		expect(payRuns(town, town)).toEqual([]);
		expect(payRuns({ history: [[], [], []] }, town)).toEqual([]);
	});

	test('one step per player, the others first and you last, saying who earns what', () => {
		expect(steps().map((s) => [s.seat, s.title, s.sub])).toEqual([
			[2, 'Basil earns 20k', '2 single shops'],
			[0, 'Ada earns 70k', '3 businesses, biggest first'],
			[1, 'You earn 20k', 'Cooper, 2 of 4 shops']
		]);
	});

	test('a player’s businesses light together, then each pays on its own, biggest first', () => {
		const ada = steps()[1];
		expect(ada.focus).toHaveLength(6);
		const { pays } = runOf(ada);
		expect(pays.map((p) => p.income)).toEqual([40_000, 20_000, 10_000]);
		expect(pays[0].at).toBeGreaterThan(200);
		for (const [i, p] of pays.slice(1).entries()) expect(p.at).toBeGreaterThan(pays[i].at);
	});

	test('single shops run faster', () => {
		const { pays } = payRuns(was, {
			...town,
			businesses: [b(0, 1, [1, 2], 20_000), b(0, 2, [3], 10_000), b(0, 3, [4], 10_000)]
		})[0];
		expect(pays[2].at - pays[1].at).toBeLessThan(pays[1].at - pays[0].at);
	});

	test('the tag counts up business by business, a note higher each', () => {
		const ada = steps()[1];
		expect(tags(ada)).toEqual(['+20k', '+40k', '+60k', '+70k']);
		const notes = ada.parts.flatMap((p) => (p.kind === 'cue' ? p.cues : []));
		expect(notes.map((c) => c.id)).toEqual(Array(4).fill('quayside.tick'));
		for (let i = 1; i < notes.length; i++)
			expect(notes[i].rate!).toBeGreaterThan(notes[i - 1].rate!);
	});

	test('your money goes up with each of your businesses, and nobody else’s is held', () => {
		const [basil, ada, you] = steps();
		expect(basil.hold ?? ada.hold).toBeUndefined();
		const held = new Map(Object.entries(you.hold!));
		expect(heldMoney(90_000, held)).toBe(70_000);
		for (const p of you.parts) if (p.kind === 'reveal') p.keys.forEach((k) => held.delete(k));
		expect(heldMoney(90_000, held)).toBe(90_000);
	});
});

// ---- real games ----------------------------------------------------------------------------------

const all = views as unknown as Record<string, { public: PublicView }>;
const told = (pub: PublicView) =>
	payoutSteps({ history: pub.history.slice(0, -1) }, pub, othersFirst(pub.seats, 0), {
		...names,
		me: 0
	});

test('no year takes longer than 13 s, and an early one is clearly shorter', () => {
	for (const v of Object.values(all))
		expect(length(told(v.public))).toBeLessThanOrEqual(PAYOUT_MAX);
	expect(length(told(all.keeping.public))).toBeLessThan(length(told(all.finished.public)) * 0.75);
	// five players with a town full of single shops
	const businesses = Array.from({ length: 60 }, (_, i) => b(i % 5, i % 12, [i], 10_000));
	const full = payoutSteps(was, { ...town, seats: 5, businesses }, [0, 1, 2, 3, 4], names);
	expect(length(full)).toBeLessThanOrEqual(PAYOUT_MAX);
});

test('no plaque covers another, on a desktop, a tablet or a phone’s whole town', () => {
	for (const v of Object.values(all))
		for (const s of told(v.public)) {
			const { pays } = runOf(s);
			for (const [layout, zoom] of [
				[TOWN_WIDE, 48],
				[TOWN_WIDE, 28],
				[TOWN_PORTRAIT, 18]
			] as const) {
				const all = plaquesFor(pays, layout.lotAt, zoom);
				expect(all).toHaveLength(pays.length);
				for (const [i, p] of all.entries()) {
					expect(p.font * zoom).toBeGreaterThanOrEqual(11 - 1e-6);
					for (const q of all.slice(i + 1))
						expect(
							Math.abs(p.x - q.x) >= (p.w + q.w) / 2 || Math.abs(p.y - q.y) >= (p.h + q.h) / 2
						).toBe(true);
				}
			}
		}
});
