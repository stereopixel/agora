import { describe, expect, test } from 'bun:test';
import views from '#lib/design/hedgerow-views.json';
import type { PublicView } from '#lib/engine/hedgerow.js';
import type { ScoreScene } from './closing.js';
import { RULES } from './data.js';
import { earned } from './earned.js';
import { eventsSince, storyFor, type Scene } from './story.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const t = { me: 0, who: (s: number) => (s ? `P${s}` : 'You'), root: '/art/hedgerow/storybook' };
const ends = ['finished', 'aloneFinished'] as const;

/** A story of just these events, at a table still playing. */
const base = { ...all.five.public, finals: [], events: [], eventCount: 0 };
const story = (...events: unknown[]) =>
	storyFor(base, { ...base, events, eventCount: events.length } as unknown as PublicView, t);
const scenes = (s: { parts: { kind: string }[] }) =>
	s.parts.flatMap((p) => (p.kind === 'board' ? [(p as unknown as { data: Scene }).data] : []));

const at = { habitat: 'mere', col: 0 };
const power = { type: 'power', seat: 1, spot: at, bird: 3 };

describe('hedgerow stories', () => {
	test('only what is new', () => {
		const now = all.finished.public;
		expect(eventsSince({ ...now, eventCount: now.eventCount - 2 }, now)).toEqual(
			now.events.slice(-2)
		);
		expect(eventsSince(null, now)).toEqual([]);
	});

	test('every kind of event has a title and time to read it', () => {
		const events = [
			{ type: 'rolled', tray: ['grub'] },
			{ type: 'used', seat: 1, habitat: 'copse' },
			{ type: 'played', seat: 1, bird: 3, spot: at, food: [0, 0, 0, 0, 0], eggs: [] },
			{ type: 'took', seat: 1, face: 'either', food: 'seed', spot: null },
			{ type: 'gained', seat: 1, food: 'berry', count: 2, spot: at },
			{ type: 'laid', seat: 1, spots: [at] },
			{ type: 'drewPath', seat: 1, slot: 1, bird: 4 },
			{ type: 'drewDeck', seat: 1, count: 2 },
			{ type: 'gave', seat: 1, paid: { type: 'egg', of: at } },
			{ type: 'gave', seat: 1, paid: { type: 'card', of: 4 } },
			{ type: 'gave', seat: 1, paid: { type: 'food', of: 'fish' } },
			{ type: 'tucked', seat: 1, spot: at, count: 1 },
			{ type: 'hunted', seat: 1, spot: at, bird: 5, caught: false },
			{ type: 'searched', seat: 1, spot: at, dice: ['vole'], food: 'vole', found: true },
			{ type: 'studied', seat: 1 },
			{ type: 'dealt', birds: [1, 2] },
			{ type: 'chose', seat: 1, bird: 2 },
			{ type: 'dropped', seat: 1, count: 1 },
			{ type: 'moved', seat: 1, from: at, to: { habitat: 'copse', col: 1 } },
			{ type: 'surveyed', round: 0, counts: [1, 2, 0, 0, 0], points: [1, 4, 0, 0, 0] },
			{ type: 'round', round: 1, start: 2 },
			{ type: 'twitcherFed', face: 'fish', count: 2 },
			{ type: 'twitcherLaid', count: 2 },
			{ type: 'twitcherDrew' },
			{ type: 'twitcherSpotted', bird: 7, slot: 0 },
			{ type: 'twitcherMarked', by: -1 }
		];
		for (const e of events) {
			const s = story(e)!;
			expect(s.steps, e.type).toHaveLength(1);
			const [one] = s.steps;
			expect(one.title).not.toContain('undefined');
			expect(one.ms).toBeGreaterThanOrEqual(900);
			const ends = one.parts.map((p) => ('ms' in p ? p.at + (p.ms ?? 0) : p.at));
			expect(Math.max(...ends), e.type).toBeLessThanOrEqual(one.ms + 60);
		}
	});

	test('what a power does says whose it is, lights it, and is one step', () => {
		const s = story(power, { type: 'laid', seat: 1, spots: [at] })!;
		expect(s.steps).toHaveLength(1);
		expect(s.steps[0].sub).toContain('power');
		expect(scenes(s.steps[0])).toEqual([{ kind: 'reserve', seat: 1, lit: 'mere:0', hide: null }]);
	});

	test('a power that stops to ask is told when it is answered, and still named', () => {
		const events = [{ type: 'used', seat: 1, habitat: 'mere' }, power];
		const asked = {
			...base,
			events,
			eventCount: 2,
			ask: { seat: 1, step: { type: 'study' } }
		} as unknown as PublicView;
		expect(storyFor(base, asked, t)!.steps).toHaveLength(1);
		const gave = { type: 'gave', seat: 1, paid: { type: 'food', of: 'fish' } };
		const now = { ...asked, ask: null, events: [...events, gave], eventCount: 3 };
		const [step] = storyFor(asked, now as unknown as PublicView, t)!.steps;
		expect(step.sub).toContain('power');
		expect(step.focus).toContain('[data-spot="mere:0"]');
	});

	test('what everyone gets is told once', () => {
		const gains = [1, 2, 0].map((seat) => ({
			type: 'gained',
			seat,
			food: 'seed',
			count: 1,
			spot: null
		}));
		const s = story(power, ...gains)!;
		expect(s.steps.map((x) => x.title)).toEqual(['Everyone gains a seed']);
		expect(s.steps[0].parts.filter((p) => p.kind === 'fly')).toHaveLength(3);
	});

	test('a bird is seen in its place only once it has landed', () => {
		const spot = { habitat: 'copse', col: 2 };
		const played = { type: 'played', seat: 0, bird: 3, spot, food: [], eggs: [] };
		const s = story(played)!;
		expect(s.aside).toBe(true);
		const [air, landed] = scenes(s.steps[0]);
		expect([air, landed]).toMatchObject([{ hide: 'copse:2' }, { hide: null, lit: 'copse:2' }]);
	});
});

describe('the final count', () => {
	test('the birds lit for a study come to what the engine counted', () => {
		for (const { public: pub } of ends.map((e) => all[e]))
			pub.finals.forEach((f, seat) => {
				for (const s of f.studies) {
					const by = earned(RULES.studies[s.study].ask, pub.players[seat].rows);
					expect(by.reduce((n, e) => n + e.adds, 0)).toBe(s.count);
				}
			});
	});

	test('every way of counting adds up, on every reserve', () => {
		for (const { public: pub } of Object.values(all))
			for (const { rows } of pub.players)
				pub.surveys.forEach((s) => {
					const sum = earned(RULES.surveys[s.survey], rows).reduce((n, e) => n + e.adds, 0);
					expect(sum).toBeGreaterThanOrEqual(0);
				});
	});

	for (const end of ends)
		test(`${end}: the lowest first, and all points add up`, () => {
			const now = all[end].public;
			const was = { ...now, finals: [], eventCount: now.eventCount };
			const { steps } = storyFor(was, now, t)!;
			const last = steps.map((s) => scenes(s).at(-1) as ScoreScene);
			const real = now.finals.map((f) => f.total);
			if (now.twitcher) real.push(now.twitcher.points);
			expect(last.at(-1)!.totals).toEqual(real);
			const order = [...new Set(last.map((s) => s.seat))];
			expect(order.map((s) => real[s])).toEqual(real.toSorted((a, b) => a - b));
			for (const s of last) expect(s.counted).toBe(true);
		});
});
