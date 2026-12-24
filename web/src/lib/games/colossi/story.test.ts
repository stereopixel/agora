import { describe, expect, test } from 'bun:test';
import views from '#lib/design/colossi-views.json';
import type { PublicView } from '#lib/engine/colossi.js';
import { beforeLastPick } from './before.js';
import { closing, linesIn, type CountScene } from './closing.js';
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
		for (const p of tags) expect((p as { why?: string }).why).toBeTruthy();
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
	for (const [v, most] of [
		['finished', 26_000],
		['finishedSeven', 32_000]
	] as const) {
		const now = all[v].public;
		const steps = closing(now, t);
		const scenes = steps.map((s) => boards(s) as CountScene[]);
		test(`${v}: each kind once for everyone, in order, and none that nobody scored`, () => {
			const scored = COLUMNS.flatMap(([key], c) =>
				now.finals.some((f) => linesIn(f, key).length) ? [c] : []
			);
			expect(scenes.map((x) => x[0].column)).toEqual([...scored, null]);
			for (const s of steps) expect(s.title.length).toBeLessThanOrEqual(34);
			expect(steps.reduce((n, s) => n + s.ms, 0)).toBeLessThan(most);
		});
		test(`${v}: all that earned points shows before they count, and they add up to the engine's`, () => {
			let totals = now.finals.map(() => 0);
			for (const [a, b] of scenes) {
				if (a.column === null || b.column === null) continue;
				expect([a.counted, b.counted]).toEqual([false, true]);
				expect(a.totals).toEqual(totals);
				a.lines.forEach((l, s) => {
					expect(l).toEqual(linesIn(now.finals[s], COLUMNS[a.column!][0]));
					expect(l.reduce((n, x) => n + x.points, 0)).toBe(a.points[s]);
				});
				totals = totals.map((n, s) => n + a.points[s]);
				expect(b.totals).toEqual(totals);
			}
			expect(totals).toEqual(now.finals.map((f) => f.total));
		});
		test(`${v}: the last step sorts the cities as the engine placed them`, () => {
			const [a, b] = scenes.at(-1)!;
			expect(a.order).toEqual(now.finals.map((_, s) => s));
			expect(b.order).toEqual(now.outcome!.toSorted((x, y) => x.rank - y.rank).map((x) => x.seat));
			if (b.column !== null) throw new Error('the last step names the winner');
			expect(b.winners).toEqual([b.order[0]]);
			b.cells.forEach((r, s) => expect(r.reduce((n, x) => n + x, 0)).toBe(now.finals[s].total));
			expect(steps.at(-1)!.title).toBe(`P${b.order[0]} wins with ${b.totals[b.order[0]]}`);
		});
	}
	test('a tie is named: broken by coins, or shared', () => {
		const now = all.finished.public;
		const top = now.finals[1].total;
		const tied = (ranks: number[]) =>
			closing({ ...now, outcome: ranks.map((rank, seat) => ({ seat, rank, score: top })) }, t).at(
				-1
			)!;
		expect(tied([2, 1, 3, 4]).sub).toBe(`You have ${top} too, but fewer coins`);
		expect(tied([1, 1, 3, 4]).title).toStartWith('You and P1 win with ');
	});
});
