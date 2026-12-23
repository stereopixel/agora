import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Event, PublicView } from '#lib/engine/briarwood.js';
import { gladeKey, heldGlades, storyFor } from './story.js';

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

	test('a battle: who attacks whom, then the roll with its losses and points', () => {
		const s = told([
			{ type: 'battle', glade: 3, attacker: 1, defender: 0 },
			{ type: 'rolled', dice: [2, 1], attacker: 2, defender: 1 },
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
		expect(s.steps.map((x) => x.title)).toEqual(['Ada attacks you', '2 hits for Ada, 1 back']);
		expect(s.steps[1].sub).toBe('Rolled 2 and 1. You lose 1 warrior, mill');
		expect(s.steps[1].parts.some((x) => x.kind === 'tag' && x.text === '+1')).toBe(true);
		expect(s.aside).toBe(false);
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

	test('a glade shows its old pieces until the last step that changes it', () => {
		const s = told([
			{ type: 'moved', seat: 1, from: 0, to: 1, count: 2 },
			{ type: 'moved', seat: 1, from: 1, to: 2, count: 2 }
		])!;
		const keys = s.steps.map((x) => x.parts.flatMap((y) => (y.kind === 'reveal' ? y.keys : [])));
		expect(keys).toEqual([[gladeKey(0)], [gladeKey(1), gladeKey(2)]]);
		const old = { ...base.glades[1], warriors: [9] } as never;
		expect(heldGlades(base.glades, new Map([[gladeKey(1), old]]))[1]).toBe(old);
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
