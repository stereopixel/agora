import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Event, PublicView } from '#lib/engine/briarwood.js';
import type { Sheet } from './battle.js';
import { gladeKey, heldView, scoreKey } from './held.js';
import { storyFor } from './story.js';

const base = (views as unknown as Record<string, { public: PublicView }>).marquise.public;
const t = { me: 0, name: (s: number) => ['Me', 'Ada', 'Basil', 'Cleo'][s] ?? `P${s}` };
/** The view after `events`, on a turn of `seat`'s. */
const after = (events: Event[], seat = 1): [PublicView, PublicView] => {
	const was = { ...base, battle: null, turn: { ...base.turn!, seat } };
	return [
		was,
		{
			...was,
			seq: was.seq + 1,
			logged: was.logged + events.length,
			events: [...was.events, ...events]
		}
	];
};
const told = (events: Event[], seat = 1) => storyFor(...after(events, seat), t);

describe('the story of an update', () => {
	test('nothing on the first view, a rewind or no news', () => {
		const [was, now] = after([{ type: 'drew', seat: 1, count: 1 }]);
		expect(storyFor(null, now, t)).toBeNull();
		expect(storyFor(now, was, t)).toBeNull();
		expect(storyFor(now, now, t)).toBeNull();
	});

	test('a battle: who attacks whom, the dice, the losses, then the points and what for', () => {
		const s = told([
			{ type: 'battle', glade: 3, attacker: 1, defender: 0 },
			{ type: 'rolled', dice: [1, 2], attacker: 2, defender: 1 },
			{
				type: 'removed',
				glade: 3,
				faction: base.players[0].faction!,
				warriors: 1,
				buildings: ['mill'],
				tokens: []
			},
			{ type: 'scored', seat: 1, points: 1 }
		])!;
		expect(s.steps.map((x) => x.title)).toEqual([
			'Ada attacks you',
			'2 hits for Ada, 1 back',
			'You lose 1 warrior and a mill',
			'Ada scores 1 point'
		]);
		expect(s.steps[1].sub).toBe('Rolled 2 and 1. The attacker takes the higher');
		expect(s.steps[3].sub).toBe('For the mill');
		const sheets = s.steps.flatMap((x) =>
			x.parts.flatMap((p) => (p.kind === 'board' ? [(p.data as Sheet).stage] : []))
		);
		expect(sheets).toEqual(['meet', 'dice', 'loss']);
		// the pieces leave the glade in the losses' step, and the total moves with its tag
		const at = (i: number, kind: string) => s.steps[i].parts.filter((p) => p.kind === kind);
		expect(at(2, 'reveal')).toMatchObject([{ keys: [gladeKey(3)] }]);
		expect(at(2, 'fly')).toHaveLength(2);
		expect(at(3, 'tag')).toMatchObject([{ text: '+1', why: 'mill' }]);
		expect(at(3, 'reveal')).toMatchObject([{ at: at(3, 'tag')[0].at, keys: [scoreKey(1)] }]);
		expect(s.aside).toBe(false);
		const ms = s.steps.reduce((n, x) => n + x.ms, 0);
		expect(ms).toBeGreaterThan(6500);
		expect(ms).toBeLessThanOrEqual(8000);
	});

	test('a battle with no hits is short, and others’ third in a turn shorter still', () => {
		const quiet = (n: number): Event[] =>
			[...Array(n).keys()].flatMap((): Event[] => [
				{ type: 'battle', glade: 3, attacker: 1, defender: 2 },
				{ type: 'rolled', dice: [0, 0], attacker: 0, defender: 0 }
			]);
		const ms = (n: number) =>
			told([{ type: 'turn', seat: 1 }, ...quiet(n)])!.steps.reduce((a, x) => a + x.ms, 0);
		expect(ms(1)).toBeLessThan(4000);
		expect(ms(2) - ms(1)).toBeLessThan(ms(1));
		expect(ms(3) - ms(2)).toBeLessThan(ms(2) - ms(1));
	});

	test('points of a stage of the turn are a step of their own, held until they land', () => {
		const [was, now] = after([{ type: 'scored', seat: 1, points: 2 }]);
		now.players = now.players.map((p, i) => (i === 1 ? { ...p, score: p.score + 2 } : p));
		const s = storyFor(was, now, t)!;
		expect(s.steps).toHaveLength(1);
		const held = new Map(Object.entries(s.steps[0].hold!));
		expect(heldView(now, held).players[1].score).toBe(was.players[1].score);
		expect(heldView(now, new Map()).players[1].score).toBe(was.players[1].score + 2);
	});

	test('a whole recruit is one step, stamped in every glade', () => {
		const s = told(
			[0, 2, 4].map(
				(glade) =>
					({ type: 'placed', seat: 1, glade, building: null, token: null, warriors: 1 }) as Event
			)
		)!;
		expect(s.steps).toHaveLength(1);
		expect(s.steps[0].parts.filter((x) => x.kind === 'stamp')).toHaveLength(3);
	});

	test('a glade that changes twice shows each state in turn', () => {
		const [was, now] = after([
			{ type: 'moved', seat: 1, from: 0, to: 1, count: 2 },
			{ type: 'moved', seat: 1, from: 1, to: 2, count: 2 }
		]);
		const s = storyFor(was, now, t)!;
		const keys = s.steps.map((x) => x.parts.flatMap((y) => (y.kind === 'reveal' ? y.keys : [])));
		expect(keys).toEqual([
			[gladeKey(0), gladeKey(1)],
			[gladeKey(1, 1), gladeKey(2)]
		]);
		const held = new Map(s.steps.flatMap((x) => Object.entries(x.hold!)));
		const eyrie = () => heldView(now, held).glades[1].warriors[1];
		const n = eyrie();
		held.delete(gladeKey(1));
		expect(eyrie()).toBe(n + 2);
		held.delete(gladeKey(1, 1));
		expect(heldView(now, held).glades[1]).toBe(now.glades[1]);
	});

	test('your own small moves play over the live table; an attack is a scene', () => {
		const move: Event = { type: 'moved', seat: 0, from: 0, to: 1, count: 1 };
		expect(told([move], 0)).toMatchObject({ aside: true, own: true });
		expect(told([{ type: 'battle', glade: 3, attacker: 0, defender: 1 }], 0)!.aside).toBe(false);
		expect(told([move], 0)!.steps[0].title).toBe('You move 1 warrior');
	});

	test('a crafted card is held up, but not your own', () => {
		const held = (seat: number) =>
			told([{ type: 'crafted', seat, face: 3 }], seat)!.steps[0].parts.some(
				(x) => x.kind === 'board'
			);
		expect([held(1), held(0)]).toEqual([true, false]);
	});

	test('every event of the sample games is told in words, none empty', () => {
		for (const v of Object.values(views as unknown as Record<string, { public: PublicView }>)) {
			const now = v.public;
			const s = storyFor({ ...now, logged: now.logged - now.events.length }, now, t);
			for (const x of s?.steps ?? []) {
				expect(x.title.length).toBeGreaterThan(3);
				expect(x.ms).toBeGreaterThan(0);
				expect(`${x.title} ${x.sub ?? ''}`).not.toMatch(
					/undefined|You (?!guess|pass|discuss)[a-z]+s /
				);
			}
		}
	});
});
