import { describe, expect, test } from 'bun:test';
import views from '#lib/design/colossi-views.json';
import type { PublicView } from '#lib/engine/colossi.js';
import { beforeLastPick } from './before.js';
import { linesIn, type CountScene } from './closing.js';
import { clashesOf, eventsSince, linesFor, netCoins, storyFor, type Scene } from './story.js';
import { COLUMNS } from './trend.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const t = { me: 0, who: (s: number) => (s ? `P${s}` : 'You') };
const boards = (s: { parts: { kind: string }[] }) =>
	s.parts.flatMap((p) => (p.kind === 'board' ? [(p as unknown as { data: Scene }).data] : []));

describe('a pick', () => {
	const now = all.seven.public;
	const was = beforeLastPick(now);
	const story = storyFor(was, now, t)!;
	test('everyone’s cards in one step, yours in the caption', () => {
		expect(story.steps).toHaveLength(1);
		const [scene] = boards(story.steps[0]);
		expect(scene.kind === 'picks' && scene.plays.map((p) => p.seat)).toEqual([0, 1, 2, 3, 4, 5, 6]);
		expect(story.steps[0].title).toStartWith('You ');
		expect(story.steps[0].title.length).toBeLessThanOrEqual(34);
	});
	test('the cities change only after the cards have been read', () => {
		const [s] = story.steps;
		expect(s.hold?.picks).toBe(was.cities);
		const reveal = s.parts.find((p) => p.kind === 'reveal')!;
		expect(reveal.at).toBeGreaterThan(1200);
		expect(s.ms).toBeGreaterThan(reveal.at);
		// seven at once, and still quick
		expect(s.ms).toBeLessThan(3500);
	});
	test('money moves for everyone at the same moment', () => {
		const last = now.events.at(-1)!;
		const moved = last.type === 'picks' ? last.plays.filter(netCoins) : [];
		const tags = story.steps[0].parts.filter((p) => p.kind === 'tag');
		expect(tags).toHaveLength(moved.length);
		expect(new Set(tags.map((p) => p.at)).size).toBe(1);
	});
	test('nothing new, no story', () => {
		expect(storyFor(now, now, t)).toBeNull();
		expect(storyFor(null, now, t)).toBeNull();
		expect(eventsSince(was, now)).toHaveLength(1);
	});
	test('the log has a line for each player', () => expect(linesFor(was, now, t)).toHaveLength(7));
});

describe('conflicts', () => {
	const now = all.war.public;
	const story = storyFor(beforeLastPick(now), now, t)!;
	test('in order: the cards, yours left and right, the others’, then the new age', () => {
		expect(story.steps.map((s) => boards(s)[0].kind)).toEqual([
			'picks',
			'war',
			'war',
			'war',
			'age'
		]);
		expect(story.steps[1].seat).toBe(0);
		expect(story.steps[3].seat).toBeNull();
	});
	test('each pair of neighbours once, both of yours first', () => {
		for (const v of [all.war, all.finished, all.finishedSeven].map((x) => x.public)) {
			const e = v.events.find((x) => x.type === 'war')!;
			if (e.type !== 'war') continue;
			for (let me = 0; me < v.seats; me++) {
				const c = clashesOf(v, e.age, e.arms, me);
				expect(c).toHaveLength(v.seats);
				expect(new Set(c.map((x) => [...x.seats].sort().join())).size).toBe(v.seats);
				expect(c.slice(0, 2).every((x) => x.seats.includes(me))).toBe(true);
			}
		}
	});
	test('its points wait for it', () => {
		const held = story.steps[1].hold!.war as PublicView['cities'];
		expect(held.every((c) => c.conflicts.length === 0)).toBe(true);
		now.cities.forEach((c, s) =>
			expect(held[s].points).toBe(c.points - c.conflicts.reduce((n, x) => n + x.points, 0))
		);
	});
});

describe('the final count', () => {
	for (const v of ['finished', 'finishedSeven']) {
		const now = all[v].public;
		const steps = storyFor({ ...now, finals: [] }, now, t)!.steps;
		const scenes = steps.map((s) => boards(s) as CountScene[]);
		test(`${v}: every score is shown before it counts, and they add up`, () => {
			for (const x of scenes) expect(x.map((y) => y.counted)).toEqual([false, true]);
			for (const [a, b] of scenes) {
				expect(a.lines.length).toBeGreaterThan(0);
				expect(b.totals[b.seat] - a.totals[a.seat]).toBe(b.points);
			}
			const end = scenes.at(-1)![1];
			expect(end.totals).toEqual(now.finals.map((f) => f.total));
			now.finals.forEach((f, s) =>
				COLUMNS.forEach(([key], c) => {
					const got = linesIn(f, key).reduce((n, l) => n + l.points, 0);
					expect(end.cells[s][c] ?? 0).toBe(got);
				})
			);
		});
		test(`${v}: column by column, the winner last in each`, () => {
			const order = scenes.map((x) => x[0].column);
			expect(order).toEqual([...order].sort((a, b) => a - b));
			for (let i = 1; i < scenes.length; i++)
				if (order[i] === order[i - 1])
					expect(now.finals[scenes[i][0].seat].total).toBeGreaterThanOrEqual(
						now.finals[scenes[i - 1][0].seat].total
					);
		});
	}
});
