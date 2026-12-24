import { describe, expect, test } from 'bun:test';
import views from '#lib/design/marchwall-views.json' with { type: 'json' };
import type { Part } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/marchwall.js';
import { ABOUT, closing, KIND_ORDER, MANY, townsBeside, type CountScene } from './closing.js';
import { MARCHWALL_SOUNDS } from './sound-ids.js';
import { heldView } from './told.js';

type Scored = Extract<Event, { kind: 'scored' }>;
const now = views.finished.public as unknown as PublicView;
const lastOf = (v: PublicView) => v.events.filter((e) => e.kind === 'scored').filter((e) => e.last);
const NAMES = ['You', 'Ada', 'Basil', 'Cleo', 'Fitzgerald'];
const t = { me: 0, who: (s: number) => NAMES[s] };
const steps = closing(now, lastOf(now), t);
const scenes = (s: { parts: Part[] }) =>
	s.parts.filter((p) => p.kind === 'board').map((p) => p.data as CountScene);
const end = (l: { ms: number }[]) => l.reduce((n, s) => n + s.ms, 0);

/** The same count with five players, each holding as much as anyone did. */
function crowded(): PublicView {
	const last = lastOf(now);
	const some = KIND_ORDER.map((k) => last.filter((e) => e.feature === k).at(-1)!);
	const events: Scored[] = [0, 1, 2, 3, 4].flatMap((s) => some.map((e) => ({ ...e, seats: [s] })));
	const each = some.reduce((n, e) => n + e.points, 0);
	return { ...now, seats: 5, scores: [0, 1, 2, 3, 4].map((s) => 40 - s + each), events };
}

describe('the order of the final count', () => {
	test('player by player, lowest total first, the winner last', () => {
		const seats = steps.map((s) => s.seat!);
		expect(seats.filter((s, i) => s !== seats[i - 1])).toEqual([1, 0, 2]);
		expect(now.outcome!.find((p) => p.seat === seats.at(-1))!.rank).toBe(1);
	});
	test('a step a kind: unfinished towns, roads, priories, fields', () => {
		expect(steps.map((s) => s.title)).toEqual([
			'Ada’s unfinished town: +11',
			'Ada’s roads: +6',
			'Ada’s fields: +12',
			'Your unfinished town: +1',
			'Your road: +3',
			'Your priory: +8',
			'Your fields: +24',
			'Basil’s unfinished town: +2',
			'Basil’s roads: +13',
			'Basil’s fields: +12'
		]);
		expect(steps[2].sub).toBe('One is shared with Basil');
	});
});

describe('the points', () => {
	test('everyone ends on the engine’s final score, and starts from what they had', () => {
		for (const view of [now, crowded()]) {
			const list = closing(view, lastOf(view), t);
			const held = new Map(list.flatMap((s) => Object.entries(s.hold ?? {})));
			if (view === now) expect(heldView(view, held).scores).toEqual(now.tally!.turns.at(-2)!);
			for (const s of list) {
				const [before, after] = scenes(s);
				for (const p of s.parts) if (p.kind === 'reveal') for (const k of p.keys) held.delete(k);
				const total = after.list.reduce((n, l) => n + l.points, 0);
				// the card's list adds up to the total on the player's own card
				expect(total).toBe(heldView(view, held).scores[s.seat!]);
				expect(before.pays.reduce((n, p) => n + p.points, 0)).toBe(before.points);
			}
			expect(held.size).toBe(0);
		}
	});
	test('a field pays 3 for each finished town beside it, on the towns themselves', () => {
		for (const e of lastOf(now).filter((x) => x.feature === 'field'))
			expect(townsBeside(now, e.members).length * 3).toBe(e.points);
		const [mine] = scenes(steps[6]);
		expect(mine.pays).toHaveLength(8);
		expect(mine.pays.every((p) => p.town && p.points === 3)).toBe(true);
	});
	test('they land together, after every number is on the map', () => {
		for (const s of steps) {
			const hit = s.parts.find((p) => p.kind === 'reveal')!.at;
			expect(s.parts.find((p) => p.kind === 'tag')).toMatchObject({ at: hit });
			expect(s.parts.filter((p) => p.kind === 'board').map((p) => p.at)).toEqual([0, hit]);
			for (const p of scenes(s)[0].pays) expect(p.at).toBeLessThan(hit - 200);
			expect(scenes(s).map((x) => x.counted)).toEqual([false, true]);
			expect(s.ms).toBeGreaterThan(hit + 600);
		}
	});
	test('nothing to count tells nothing', () => {
		expect(closing(now, [], t)).toEqual([]);
	});
});

test('three players take about 25 seconds, and five with every kind not much more', () => {
	expect(end(steps)).toBeLessThan(25000);
	const many = crowded();
	const five = closing(many, lastOf(many), t);
	expect(20).toBeGreaterThan(MANY);
	expect(five).toHaveLength(10);
	expect(scenes(five[0])[0].kinds).toEqual(['town', 'road', 'priory']);
	expect(end(five)).toBeLessThan(ABOUT + 4000);
});

test('captions fit a phone, and only the pack’s sounds play', () => {
	const many = crowded();
	const ids = new Set<string>(MARCHWALL_SOUNDS);
	for (const s of [...steps, ...closing(many, lastOf(many), t)]) {
		if (s.seat !== 4) expect(s.title.length).toBeLessThanOrEqual(34);
		for (const p of s.parts)
			if (p.kind === 'cue') for (const c of p.cues) expect(ids.has(c.id)).toBe(true);
	}
});
