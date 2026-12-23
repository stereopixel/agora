import { describe, expect, test } from 'bun:test';
import views from '#lib/design/emberholm-views.json';
import type { Part, Story } from '#lib/design/motion/story.js';
import { heldBy } from '#lib/design/motion/story.js';
import {
	GOODS,
	type Counts,
	type Event,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import { heldView } from './held.js';
import { hexAt, isOwn, storyFor, type Seen, type Teller } from './story.js';

const Z = [0, 0, 0, 0, 0, 0, 0, 0];
const c = (...n: number[]) => [...n, ...Z].slice(0, 8);
type View = { public: PublicView; private: PrivateView };
const all = views as unknown as Record<string, View>;

const base = (state = 'main'): Seen & { pub: PublicView; priv: PrivateView } => ({
	pub: all[state].public,
	priv: all[state].private
});
/** The table after `events`: cards moved as `cards` and `counts` say. */
function after(
	was: ReturnType<typeof base>,
	events: Event[],
	o: { cards?: number[]; counts?: Counts; pub?: Partial<PublicView> } = {}
) {
	return {
		pub: {
			...was.pub,
			seq: was.pub.seq + events.length,
			events: [...was.pub.events, ...events],
			players: was.pub.players.map((p, s) => ({ ...p, cards: p.cards + (o.cards?.[s] ?? 0) })),
			...o.pub
		},
		priv: { ...was.priv, counts: was.priv.counts.map((n, g) => n + (o.counts?.[g] ?? 0)) }
	};
}
const me = base().priv.seat;
const t: Teller = {
	me,
	who: (s) => (s === me ? 'You' : `P${s}`),
	root: '/art'
};
const kinds = (s: Story, kind: Part['kind']) =>
	s.steps.flatMap((x) => x.parts.filter((p) => p.kind === kind));
/** What the table shows with the first `n` reveals of `story` done. */
function shown(now: Seen, story: Story, n: number) {
	const held = heldBy(story.steps);
	const keys = story.steps.flatMap((s) =>
		s.parts.toSorted((a, b) => a.at - b.at).flatMap((p) => (p.kind === 'reveal' ? [p.keys] : []))
	);
	for (const k of keys.slice(0, n).flat()) held.delete(k);
	return heldView(now, held);
}

describe('a roll and what it pays', () => {
	const [a, b] = [(me + 1) % 4, (me + 2) % 4];
	const was = base();
	const events: Event[] = [
		{ type: 'rolled', seat: a, dice: [3, 5] },
		{
			type: 'produced',
			gains: [
				[me, c(2, 1)],
				[b, c(0, 1)]
			],
			from: [
				{ hex: 4, seat: me, counts: c(2) },
				{ hex: 9, seat: me, counts: c(0, 1) },
				{ hex: 9, seat: b, counts: c(0, 1) }
			]
		}
	];
	const cards = [0, 1, 2, 3].map((s) => (s === me ? 3 : s === b ? 1 : 0));
	const now = after(was, events, { cards, counts: c(2, 1), pub: { dice: [3, 5] } });
	const story = storyFor(was, now, t)!;

	test('the dice first, then everyone paid at once: yours in the title, the others under it', () => {
		expect(story.steps.map((s) => s.title)).toEqual([`P${a} rolled 8`, 'You get 3 cards']);
		expect(story.steps[1].sub).toContain(`P${b}: a brick`);
		// nobody is singled out, so no card is dimmed
		expect(story.steps.map((s) => s.seat)).toEqual([null, null]);
		expect(story.aside).toBe(false);
		const [, pay] = kinds(story, 'board').flatMap((p) => (p.kind === 'board' ? [p.data] : []));
		expect(pay).toEqual({ kind: 'pay', hexes: expect.arrayContaining([4, 9]) });
	});

	test('a big roll pays everyone at once: every card is up to be read before the first leaves', () => {
		const every = [0, 1, 2, 3].map((s) => ({ hex: s, seat: s, counts: c(2, 1) }));
		const big: Event[] = [
			events[0],
			{ type: 'produced', gains: every.map((x) => [x.seat, x.counts]), from: every }
		];
		const full = after(was, big, { cards: [3, 3, 3, 3], counts: c(2, 1) });
		const told = storyFor(was, full, t)!;
		expect(told.steps).toHaveLength(2);
		const flights = told.steps[1].parts.flatMap((p) => (p.kind === 'fly' ? [p] : []));
		expect(flights).toHaveLength(12);
		const up = Math.max(...flights.map((f) => f.at));
		const leave = flights.map((f) => f.at + f.hang!);
		// the last one still hangs long enough to be read, and no card rushes home
		expect(Math.min(...leave) - up).toBeGreaterThanOrEqual(800);
		for (const f of flights) expect(f.ms! - f.hang!).toBeGreaterThanOrEqual(1000);
		// one player's cards don't wait for another's: the whole roll stays short
		expect(told.steps.reduce((n, s) => n + s.ms, 0)).toBeLessThan(7500);
	});

	test('cards off one hex fan out, and each lands on the place kept for it', () => {
		const pay = story.steps[1];
		const flights = pay.parts.flatMap((p) => (p.kind === 'fly' ? [p] : []));
		const nine = flights.filter((f) => f.from.includes(hexAt(9)));
		expect(nine.map((f) => f.slot)).toEqual([-0.4, 0.4]);
		const theirs = flights.find((f) => f.seat === b)!;
		const [first] = pay.parts.flatMap((p) => (p.kind === 'receipt' && p.seat === b ? [p] : []));
		expect(first).toMatchObject({ at: 0, items: [{ n: 0 }] });
		expect(theirs.to[0]).toBe(`[data-got="${b}-${first.items[0].name}"]`);
	});

	test('a roll that pays only others says how many', () => {
		const theirs: Event[] = [
			events[0],
			{
				type: 'produced',
				gains: [
					[a, c(1)],
					[b, c(0, 1)]
				],
				from: [
					{ hex: 4, seat: a, counts: c(1) },
					{ hex: 9, seat: b, counts: c(0, 1) }
				]
			}
		];
		const cards = [0, 1, 2, 3].map((s) => (s === a || s === b ? 1 : 0));
		const told = storyFor(was, after(was, theirs, { cards }), t)!;
		expect(told.steps[1].title).toBe('The roll pays 2 players');
	});

	test('every card flies from the hex that paid it', () => {
		const from = kinds(story, 'fly').map((p) => (p.kind === 'fly' ? p.from[0] : ''));
		expect(from).toEqual([hexAt(9), hexAt(4), hexAt(4), hexAt(9)]);
	});

	test('the counts climb one card at a time, from the old hand to the new', () => {
		const lumber = (n: number) => shown(now, story, n).priv!.counts[0] - was.priv.counts[0];
		const mine = (n: number) => shown(now, story, n).pub!.players[me].cards;
		// reveals: the dice, their card, then your three
		expect([0, 2, 3, 4, 5].map(lumber)).toEqual([0, 0, 1, 2, 2]);
		expect([2, 3, 4, 5].map((n) => mine(n) - was.pub.players[me].cards)).toEqual([0, 1, 2, 3]);
	});

	test('a receipt says who got what and how many, and yours adds up', () => {
		const said = kinds(story, 'receipt').flatMap((p) => (p.kind === 'receipt' ? [p] : []));
		const last = (seat: number) =>
			said.findLast((p) => p.seat === seat)!.items.map((x) => [x.name, x.n]);
		expect(last(b)).toEqual([['brick', 1]]);
		expect(last(me)).toEqual([
			['lumber', 2],
			['brick', 1]
		]);
	});

	test('each card of yours sounds a step higher', () => {
		const rates = story.steps[1].parts.flatMap((p) =>
			p.kind === 'cue' ? p.cues.flatMap((q) => (q.id === 'emberholm.goods' ? [q.rate!] : [])) : []
		);
		// a rival's single card, then your three
		expect(rates).toHaveLength(4);
		expect(rates).toEqual(rates.toSorted((x, y) => x - y));
		expect(new Set(rates).size).toBe(3);
	});

	test('the dice in the corner wait for the tumble', () => {
		expect(shown(now, story, 0).pub!.dice).toEqual(was.pub.dice);
		expect(shown(now, story, 1).pub!.dice).toEqual([3, 5]);
	});
});

describe('the robber', () => {
	const thief = (me + 1) % 4;
	const was = base();
	const good = was.priv.counts.findIndex((n) => n > 0);
	const hex = was.pub.robber === 0 ? 1 : 0;
	const events: Event[] = [
		{ type: 'robber', seat: thief, hex },
		{ type: 'took', seat: thief, from: me, got: true }
	];
	const lost = c().map((_, g) => (g === good ? -1 : 0));
	const cards = [0, 1, 2, 3].map((s) => (s === me ? -1 : s === thief ? 1 : 0));

	test('walks to its hex before it takes the card', () => {
		const now = after(was, events, { cards, counts: lost, pub: { robber: hex } });
		const story = storyFor(was, now, t)!;
		expect(story.steps).toHaveLength(2);
		// on its hex, crossing (on none), then on the new one
		expect([0, 1, 2].map((n) => shown(now, story, n).pub!.robber)).toEqual([
			was.pub.robber,
			-1,
			hex
		]);
	});

	test('names a card stolen from you, for you alone', () => {
		const yours = storyFor(was, after(was, events, { cards, counts: lost }), t)!;
		expect(yours.steps[1].sub).toBe(`The card is ${GOODS[good]}`);
		const watching = { ...t, me: (me + 2) % 4 };
		const theirs = storyFor(was, after(was, events, { cards }), watching)!;
		expect(theirs.steps[1].sub).toBe('One card, face down');
		const flown = theirs.steps[1].parts.flatMap((p) => (p.kind === 'fly' ? [p.img] : []));
		expect(flown.every((x) => x?.includes('back-resource'))).toBe(true);
	});
});

describe('scenes and asides', () => {
	const was = base();
	const built: Event = { type: 'built', seat: was.pub.current, piece: 'road', at: 3 };

	test('a small move in a turn plays over the live table; a roll is a scene', () => {
		expect(storyFor(was, after(was, [built]), t)?.aside).toBe(true);
		const roll: Event = { type: 'rolled', seat: 1, dice: [1, 1] };
		expect(storyFor(was, after(was, [roll]), t)?.aside).toBe(false);
	});

	test('your own small moves are marked, so they never take your buttons', () => {
		const mine = { ...t, me: was.pub.current };
		const theirs = { ...t, me: (was.pub.current + 1) % 4 };
		expect(isOwn(storyFor(was, after(was, [built]), mine)!.steps[0])).toBe(true);
		expect(isOwn(storyFor(was, after(was, [built]), theirs)!.steps[0])).toBe(false);
	});

	test('nothing new, the first view and a rewind tell nothing', () => {
		expect(storyFor(was, was, t)).toBeNull();
		expect(storyFor({ pub: null, priv: null }, was, t)).toBeNull();
		expect(storyFor(after(was, [built]), was, t)).toBeNull();
	});
});

describe('what goes up', () => {
	const was = base('ashMain');
	const seat = (me + 1) % 4;
	const ash = (event: object) => ({ type: 'ash', event }) as Event;

	test('a piece falls into place, then shows, with a callout saying who built it', () => {
		const at = was.pub.buildings.findIndex((b) => !b);
		const buildings = was.pub.buildings.map((b, i) =>
			i === at ? { owner: seat, city: false } : b
		);
		const now = after(was, [{ type: 'built', seat, piece: 'settlement', at }], {
			pub: { buildings }
		});
		const story = storyFor(was, now, t)!;
		const [scene] = kinds(story, 'board').flatMap((p) => (p.kind === 'board' ? [p.data] : []));
		expect(scene).toMatchObject({ kind: 'land', drops: [{ piece: 'settlement', corner: at }] });
		expect(shown(now, story, 0).pub!.buildings[at]).toBeNull();
		expect(shown(now, story, 1).pub!.buildings[at]).toEqual({ owner: seat, city: false });
		const [say] = kinds(story, 'callout');
		expect(say).toMatchObject({ text: `P${seat} builds a settlement`, seat });
	});

	test('a card you buy is not in your hand until it lands', () => {
		const devs = [...was.priv!.devs, { card: 999, dev: null, fresh: true }];
		const held = (n: number) =>
			new Map<string, unknown>([['flow:1', { seat: me, field: 'devs', n, goods: null }]]);
		const view = { pub: was.pub, priv: { ...was.priv!, devs } as typeof was.priv };
		expect(heldView(view, held(1)).priv!.devs).toEqual(was.priv!.devs);
		expect(heldView(view, new Map()).priv!.devs).toHaveLength(devs.length);
	});

	test('a city track holds its old level until the card has filled in', () => {
		const levels = [2, 0, 0] as [number, number, number];
		const players = was.pub.ashfleet!.players.map((p, s) => (s === seat ? { ...p, levels } : p));
		const now = after(was, [ash({ type: 'improved', seat, track: 'trade', level: 2 })], {
			pub: { ashfleet: { ...was.pub.ashfleet!, players } }
		});
		const story = storyFor(was, now, t)!;
		const level = (n: number) => shown(now, story, n).pub!.ashfleet!.players[seat].levels[0];
		expect([level(0), level(1)]).toEqual([1, 2]);
	});
});

describe('the fleet', () => {
	const was = base('ashNear');
	const steps = was.pub.ashfleet!.fleetSteps;
	const events: Event[] = [
		{ type: 'ash', event: { type: 'fleet', step: steps } },
		{ type: 'ash', event: { type: 'attack', fleet: 3, island: 1, held: false } }
	];
	const now = after(was, events, {
		pub: {
			ashfleet: {
				...was.pub.ashfleet!,
				fleet: 0,
				guards: was.pub.ashfleet!.guards.map((g) => g && { ...g, active: false })
			}
		}
	});
	const story = storyFor(was, now, t)!;

	test('sails in, lands, and only then are the guards idle and the fleet back at sea', () => {
		const fleet = (n: number) => shown(now, story, n).pub!.ashfleet!.fleet;
		expect([0, 1, 2].map(fleet)).toEqual([steps - 1, steps, 0]);
		const up = (n: number) =>
			shown(now, story, n).pub!.ashfleet!.guards.filter((g) => g?.active).length;
		expect(up(1)).toBe(was.pub.ashfleet!.guards.filter((g) => g?.active).length);
		expect(up(2)).toBe(0);
	});
});

test('every hold is revealed by its own story', () => {
	for (const state of ['main', 'ashMain', 'tideAsh']) {
		const v = base(state);
		// every event the sample remembers, told at once
		const was = { ...v, pub: { ...v.pub, seq: v.pub.seq - v.pub.events.length } };
		const story = storyFor(was, v, t)!;
		const revealed = new Set(
			kinds(story, 'reveal').flatMap((p) => (p.kind === 'reveal' ? p.keys : []))
		);
		expect([...heldBy(story.steps).keys()].filter((k) => !revealed.has(k))).toEqual([]);
		for (const s of story.steps) {
			// short enough for a phone's bar beside its controls
			expect(s.title.length).toBeGreaterThan(3);
			expect(s.title.length).toBeLessThanOrEqual(34);
			expect(Math.max(0, ...s.parts.map((p) => p.at))).toBeLessThanOrEqual(s.ms);
		}
	}
});

describe("Ashfleet's opening", () => {
	test('the second placement is told as the city it is', () => {
		const was = base('ashSecond');
		const seat = was.pub.current;
		const told = storyFor(
			{ ...was, pub: { ...was.pub, phase: 'opening' } },
			after(was, [
				{ type: 'built', seat, piece: 'city', at: 5 },
				{ type: 'built', seat, piece: 'road', at: 5 }
			]),
			t
		)!;
		expect(told.steps[0].title).toContain('a city and a road');
	});
});
