import { describe, expect, test } from 'bun:test';
import views from '#lib/design/hedgerow-views.json';
import recorded from '#lib/design/hedgerow-turns.json';
import type { PublicView } from '#lib/engine/hedgerow.js';
import { before } from './before.js';
import { closing, folded, type ScoreScene } from './closing.js';
import { RULES } from './data.js';
import { earned } from './earned.js';
import { survey, type SurveyScene } from './surveying.js';
import { eventsSince, storyFor, type Scene } from './story.js';
import { turnNow } from './turn.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const t = { me: 0, who: (s: number) => (s ? `P${s}` : 'You'), root: '/art/hedgerow/storybook' };
const ends = ['finished', 'aloneFinished', 'aloneLost'] as const;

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
			{ type: 'gave', seat: 1, paid: { type: 'egg', of: at }, bird: null },
			{ type: 'gave', seat: 1, paid: { type: 'card', of: 4 }, bird: 9 },
			{ type: 'gave', seat: 1, paid: { type: 'food', of: 'fish' }, bird: null },
			{ type: 'tucked', seat: 1, spot: at, count: 1 },
			{ type: 'hunted', seat: 1, spot: at, bird: 5, caught: false },
			{ type: 'searched', seat: 1, spot: at, dice: ['vole'], food: 'vole', found: true },
			{ type: 'studied', seat: 1 },
			{ type: 'dealt', birds: [1, 2] },
			{ type: 'chose', seat: 1, bird: 2 },
			{ type: 'dropped', seat: 1, birds: [8] },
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
		for (const x of scenes(s.steps[0]))
			expect(x).toMatchObject({ kind: 'reserve', seat: 1, lit: 'mere:0' });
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
		const spot = { habitat: 'copse' as const, col: base.players[0].rows[0].length - 1 };
		const { bird } = base.players[0].rows[0][spot.col];
		const played = { type: 'played', seat: 0, bird, spot, food: [1, 0, 0, 0, 0], eggs: [] };
		const s = story(played)!;
		expect(s.aside).toBe(true);
		const seen = scenes(s.steps[0]) as Extract<Scene, { kind: 'reserve' }>[];
		const [air, landed] = [seen[0], seen.at(-1)!];
		expect(seen.some((x) => x.showing?.bird === bird)).toBe(true);
		expect(air.pub.players[0].rows[0]).toHaveLength(spot.col);
		expect(air.pub.players[0].food[0]).toBe(base.players[0].food[0] + 1);
		expect(landed).toMatchObject({ lit: `copse:${spot.col}` });
		expect(landed.pub.players[0]).toEqual(base.players[0]);
	});
});

describe('whole turns, as the engine played them', () => {
	const turns = Object.entries(recorded as unknown as Record<string, { public: PublicView }[]>);
	/** What of a view a story shows changing. */
	const drawn = (p: PublicView) => ({
		players: p.players.map(({ food, rows, hand, points }) => ({
			food,
			rows: rows.map((r) => r.map((b) => ({ ...b, watched: false }))),
			hand,
			points
		})),
		deck: p.deck,
		discards: p.discards.length
	});

	for (const [name, views] of turns) {
		const pubs = views.map((v) => v.public);
		test(`${name}: taking events back gives the view there was before them`, () => {
			for (const [i, now] of pubs.entries())
				if (i) {
					const was = pubs[i - 1];
					expect(drawn(before(now, eventsSince(was, now)))).toEqual(drawn(was));
				}
		});

		test(`${name}: numbers go from the last view to the next, on the board of who acts`, () => {
			const seat = pubs[0].current!;
			let receipts = 0;
			for (const [i, now] of pubs.entries()) {
				if (!i) continue;
				const s = storyFor(pubs[i - 1], now, { ...t, start: pubs[0] });
				if (!s) continue;
				// a rival's turn holds the bar to its end, what it came to included
				expect(s.own).toBe(false);
				const seen = s.steps.flatMap(scenes) as Extract<Scene, { kind: 'reserve' }>[];
				expect(drawn(seen[0].pub)).toEqual(drawn(pubs[i - 1]));
				expect(drawn(seen.at(-1)!.pub)).toEqual(drawn(now));
				// a bird that watches answers from its own reserve
				const acts = eventsSince(pubs[i - 1], now).flatMap((e) => ('seat' in e ? [e.seat] : []));
				for (const x of seen) expect([null, seat, ...acts]).toContain(x.seat);
				receipts += s.steps.filter((x) => x.parts.some((p) => p.kind === 'receipt')).length;
				for (const step of s.steps) {
					expect(step.title).not.toMatch(/undefined|NaN/);
					expect(step.ms).toBeLessThan(5000);
				}
			}
			expect(receipts).toBe(1);
		});
	}

	test('the turn being taken is known from its first act to its last', () => {
		for (const [, views] of turns) {
			const at = views.map((v) => turnNow(v.public)?.seat ?? null);
			const seat = views[0].public.current;
			expect(at[0]).toBeNull();
			expect(at.slice(1, -1).every((s) => s === seat)).toBe(true);
			expect(at.at(-1)).toBeNull();
		}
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

	const counted = (end: (typeof ends)[number]) => {
		const now = all[end].public;
		return { now, steps: storyFor({ ...now, finals: [] }, now, t)!.steps };
	};

	for (const end of ends)
		test(`${end}: the lowest first, and all points add up`, () => {
			const { now, steps } = counted(end);
			const last = steps.map((s) => scenes(s).at(-1) as ScoreScene);
			const real = now.finals.map((f) => f.total);
			if (now.twitcher) real.push(now.twitcher.points);
			expect(last.at(-1)!.totals).toEqual(real);
			const order = [...new Set(last.map((s) => s.seat))];
			expect(order.map((s) => real[s])).toEqual(real.toSorted((a, b) => a - b));
			for (const s of last) expect(s.counted).toBe(true);
			for (const seat of order) {
				const { list } = last.findLast((s) => s.seat === seat)!;
				for (const l of [list, folded(list)])
					expect(l.reduce((n, x) => n + x.points, 0)).toBe(real[seat]);
				expect(folded(list).length).toBeLessThanOrEqual(4);
			}
		});

	for (const end of ends)
		test(`${end}: what the birds show is what lands, and is tagged with what for`, () => {
			for (const step of counted(end).steps) {
				const s = scenes(step).at(-1) as ScoreScene;
				expect(s.points).toBeGreaterThan(0);
				if (s.onBirds && !s.tally)
					expect(s.lit.reduce((n, m) => n + Number(m.text), 0)).toBe(s.points);
				const tags = step.parts.filter((p) => p.kind === 'tag');
				expect(tags).toHaveLength(1);
				expect(tags[0]).toMatchObject({ seat: s.seat, text: `+${s.points}` });
				expect(tags[0].why!.length).toBeGreaterThan(2);
				expect(step.sub!.length).toBeLessThanOrEqual(34);
			}
		});

	test('four players take about half a minute, alone about a quarter', () => {
		const secs = (end: (typeof ends)[number]) =>
			counted(end).steps.reduce((n, s) => n + s.ms, 0) / 1000;
		expect(secs('finished')).toBeLessThan(35);
		expect(secs('aloneFinished')).toBeLessThan(19);
	});

	test('level on points, the one who wins on food left is told last', () => {
		const { finished } = all;
		const now = structuredClone(finished.public);
		now.finals = now.finals.map((f) => ({ ...f, total: 80 }));
		now.outcome = [2, 0, 3, 1].map((seat, i) => ({ seat, score: 80, rank: i + 1 }));
		const seats = closing(now, t).map((s) => s.seat);
		expect([...new Set(seats)]).toEqual([1, 3, 0, 2]);
	});
});

describe('the survey of a round', () => {
	const now = all.five.public;
	const round = now.surveys.findIndex((s) => !s.points);
	const { counts } = now.surveys[round];
	const event = { type: 'surveyed' as const, round, counts, points: [4, 1, 0, 0, 2] };

	test('the birds lit on your reserve come to your count', () => {
		for (const { public: pub } of Object.values(all))
			for (const [me, { rows }] of pub.players.entries())
				for (const s of pub.surveys.filter((x) => !x.points)) {
					const by = earned(RULES.surveys[s.survey], rows);
					expect(by.reduce((n, e) => n + e.adds, 0)).toBe(s.counts[me]);
				}
	});

	test('lit one by one, then everyone’s points land at once, tagged', () => {
		const step = survey(event, now, t);
		const seen = scenes(step) as SurveyScene[];
		expect(seen.map((s) => s.lit.length)).toEqual([
			...seen.map((_, i) => i).slice(0, -1),
			seen.length - 2
		]);
		expect(Number(seen.at(-1)!.lit.at(-1)?.text ?? 0)).toBe(counts[0]);
		const real = now.players.map((p) => p.points);
		expect(seen.at(-1)).toMatchObject({ counted: true, totals: real });
		expect(seen[0].totals).toEqual(real.map((n, s) => n - event.points[s]));
		expect(step.hold).toEqual({ surveyed: seen[0].totals });
		const tags = step.parts.filter((p) => p.kind === 'tag');
		expect(tags.map((p) => p.text)).toEqual(['+4', '+1', '+2']);
		expect(new Set(tags.map((p) => p.at)).size).toBe(1);
		expect(tags.every((p) => p.why === 'goal')).toBe(true);
	});
});
