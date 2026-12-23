import { describe, expect, test } from 'bun:test';
import type { Part } from '#lib/design/motion/story.js';
import type { LotState, Offer } from '#lib/engine/quayside.js';
import {
	beats,
	colourAside,
	heldBusinesses,
	heldLots,
	heldYear,
	isAside,
	lotAt,
	sceneFor,
	storyFor,
	type StoryView
} from './story.js';

const view = (history: number[][]) => ({
	seats: 3,
	history,
	businesses: [
		{ owner: 0, trade: 3, lots: [1, 2, 3], income: 40000 },
		{ owner: 0, trade: 0, lots: [9, 10], income: 20000 },
		{ owner: 1, trade: 5, lots: [20], income: 10000 }
	]
});

describe('quayside beats', () => {
	test('the first view sets where new starts', () => {
		expect(beats(null, view([[1, 2, 3]]))).toEqual([]);
	});

	test('a year paid: one beat per multi-lot business (biggest first) and one for single shops', () => {
		const out = beats(
			view([[1, 2, 3]]),
			view([
				[1, 2, 3],
				[60000, 10000, 0]
			])
		);
		expect(out.map((b) => b.kind)).toEqual(['business', 'business', 'singles']);
		expect(out[0]).toMatchObject({ owner: 0, trade: 3, lots: [1, 2, 3], income: 40000, year: 1 });
		expect(out[1]).toMatchObject({ owner: 0, trade: 0, lots: [9, 10], income: 20000 });
		expect(out[2]).toMatchObject({ owner: 1, items: [{ lot: 20, income: 10000 }], total: 10000 });
	});

	test('nothing new, or the game went back: no beat', () => {
		const h = [[1, 2, 3]];
		expect(beats(view(h), view(h))).toEqual([]);
		expect(beats(view([...h, ...h]), view(h))).toEqual([]);
	});
});

// ---- the story ---------------------------------------------------------------------------------

const N = 24;
const empty = (): LotState[] => Array.from({ length: N }, () => ({ owner: null, shop: null }));
const base = (o: Partial<StoryView> = {}): StoryView => ({
	seats: 4,
	year: 2,
	years: 6,
	phase: 'building',
	lots: empty(),
	businesses: [],
	history: [[1, 1, 1, 1]],
	deals: [],
	tileTrades: [],
	...o
});
const names = { me: 1, name: (s: number) => (s === 1 ? 'You' : ['Ada', '', 'Basil', 'Cleo'][s]) };
const kinds = (parts: Part[]) => parts.map((p) => p.kind);
const at = (lots: LotState[], i: number, l: LotState) => {
	lots[i] = l;
	return lots;
};

describe('storyFor', () => {
	test('nothing to tell: the first view, the game going back, no change', () => {
		expect(storyFor(null, base(), names)).toBeNull();
		expect(storyFor(base({ year: 3 }), base(), names)).toBeNull();
		expect(storyFor(base(), base(), names)).toBeNull();
	});

	test('sealed builds open one player at a time: the others after you first, you last', () => {
		const was = empty();
		for (const [lot, owner] of [
			[0, 0],
			[1, 1],
			[2, 2],
			[3, 3],
			[4, 2]
		])
			was[lot] = { owner, shop: null };
		const now = was.map((l) => ({ ...l, shop: l.owner === null ? null : 4 }));
		const story = storyFor(base({ lots: was }), base({ lots: now }), names)!;
		expect(story.steps.map((s) => s.seat)).toEqual([2, 3, 0, 1]);
		expect(story.steps[0].title).toBe('Basil builds 2 shops');
		expect(story.steps[3].title).toBe('You build a Bakery');
		// each shop is held back until its step lands it, one after the other
		const basil = story.steps[0];
		expect(basil.hold).toEqual({ 'lot:2': was[2], 'lot:4': was[4] });
		const reveals = basil.parts.filter((p) => p.kind === 'reveal');
		expect(reveals.map((p) => (p.kind === 'reveal' ? p.keys : []))).toEqual([['lot:2'], ['lot:4']]);
		expect(reveals[1].at).toBeGreaterThan(reveals[0].at);
		// the first step sounds the reveal; each shop sounds as a piece, others quieter
		expect(basil.parts.some((p) => p.kind === 'cue' && p.cues[0].id === 'quayside.reveal')).toBe(
			true
		);
		const mine = story.steps[3].parts.find(
			(p) => p.kind === 'cue' && p.cues[0].id === 'quayside.build'
		);
		const theirs = basil.parts.find((p) => p.kind === 'cue' && p.cues[0].id === 'quayside.build');
		expect(mine?.kind === 'cue' && mine.cues[0].gain).toBe(1);
		expect(theirs?.kind === 'cue' && (theirs.cues[0].gain ?? 1)).toBeLessThan(1);
	});

	test('a business that grew is ringed after its shop lands; a complete one throws confetti', () => {
		const was = at(at(empty(), 5, { owner: 0, shop: 0 }), 6, { owner: 0, shop: 0 });
		was[7] = { owner: 0, shop: null };
		const now = at([...was], 7, { owner: 0, shop: 0 });
		const story = storyFor(
			base({ lots: was }),
			base({ lots: now, businesses: [{ owner: 0, trade: 0, lots: [5, 6, 7], income: 30000 }] }),
			names
		)!;
		const [step] = story.steps;
		expect(kinds(step.parts)).toContain('ring');
		expect(kinds(step.parts)).toContain('confetti');
		expect(step.sub).toBe('Chandler complete: all 3 shops');
		const ring = step.parts.find((p) => p.kind === 'ring')!;
		const land = step.parts.find((p) => p.kind === 'reveal')!;
		expect(ring.at).toBeGreaterThan(land.at);
		expect(ring.kind === 'ring' && ring.anchors).toEqual([5, 6, 7].map(lotAt));
	});

	test('the year pays business by business, and each card counts up by what each one paid', () => {
		const businesses = [
			{ owner: 0, trade: 10, lots: [1, 2, 3], income: 40000 },
			{ owner: 0, trade: 4, lots: [4, 5], income: 20000 },
			{ owner: 0, trade: 1, lots: [6], income: 10000 },
			{ owner: 0, trade: 2, lots: [7], income: 10000 },
			{ owner: 1, trade: 5, lots: [8, 9], income: 20000 }
		];
		const was = base({ businesses });
		const now = base({
			businesses,
			history: [
				[1, 1, 1, 1],
				[80000, 20000, 0, 0]
			]
		});
		const steps = storyFor(was, now, names)!.steps;
		expect(steps.map((s) => s.title)).toEqual([
			'Ada’s Warehouse +40k',
			'Ada’s Bakery +20k',
			'Ada’s 2 single shops +20k',
			'Your Cooper +20k'
		]);
		const tags = (i: number) => steps[i].parts.flatMap((p) => (p.kind === 'tag' ? [p.text] : []));
		// the card's tag rolls up 20k a tick, in step with the sound climbing a scale
		expect(tags(0)).toEqual(['+20k', '+40k']);
		expect(tags(1)).toEqual(['+60k']);
		expect(tags(2)).toEqual(['+80k']);
		const ticks = steps[0].parts.flatMap((p) => (p.kind === 'cue' ? p.cues : []));
		expect(ticks.map((c) => c.id)).toEqual(['quayside.tick', 'quayside.tick']);
		expect(ticks[1].rate!).toBeGreaterThan(ticks[0].rate!);
		expect(steps[2].parts.filter((p) => p.kind === 'fly')).toHaveLength(2);
		expect(steps[1].sub).toBe('2 of 4 shops · Ada: +60k of +80k this year');
		// each step's plaque is that business, drawn on the board
		const board = steps[0].parts.find((p) => p.kind === 'board');
		expect(board?.kind === 'board' && board.data).toMatchObject({ kind: 'business', trade: 10 });
	});

	test('a deal: the tiles fly as their pictures, money as coins, and a lot turns to its new owner', () => {
		const was = at(empty(), 3, { owner: 0, shop: null });
		const now = at([...was], 3, { owner: 2, shop: null });
		const offer: Offer = {
			id: 7,
			from: 0,
			to: 2,
			give: { lots: [3], tiles: [11], money: 0, trades: [] },
			take: { lots: [], tiles: [], money: 30000, trades: [] },
			takers: [],
			declined: []
		};
		const story = storyFor(
			base({ lots: was, phase: 'trading', tileTrades: [[11, 4]] }),
			base({ lots: now, phase: 'trading', tileTrades: [[11, 4]], deals: [{ year: 2, offer }] }),
			names
		)!;
		// trading goes on: the deal plays over the live table
		expect(story.aside).toBe(true);
		const [step] = story.steps;
		expect(step.title).toBe('Ada and Basil trade');
		expect(step.sub).toBe('Ada gives a Bakery tile, lot 4 · Basil gives 30k');
		const flies = step.parts.filter((p) => p.kind === 'fly');
		expect(flies[0]).toMatchObject({
			seat: 0,
			to: ['[data-mat-seat="2"] [data-tile="4"]', '[data-mat-seat="2"]']
		});
		expect(flies[0].kind === 'fly' && flies[0].img).toBeTruthy();
		expect(step.hold).toEqual({ 'lot:3': was[3] });
		const tags = step.parts.flatMap((p) => (p.kind === 'tag' ? [[p.seat, p.text]] : []));
		expect(tags).toEqual([
			[0, '+30k'],
			[2, '−30k']
		]);
	});

	test('deeds kept: each player’s flags land in turn', () => {
		const now = at(at(at(empty(), 0, { owner: 0, shop: null }), 1, { owner: 1, shop: null }), 2, {
			owner: 2,
			shop: null
		});
		const story = storyFor(
			base({ phase: 'keeping' }),
			base({ lots: now, phase: 'trading' }),
			names
		)!;
		expect(story.steps.map((s) => s.title)).toEqual([
			'Basil takes 1 lot',
			'Ada takes 1 lot',
			'You take 1 lot'
		]);
		expect(story.summary).toBe('Everyone’s deeds are on the map');
	});
});

describe('what the board shows while a story plays', () => {
	test('held lots keep their old state, and businesses leave them out', () => {
		const lots: LotState[] = [
			{ owner: 0, shop: 3 },
			{ owner: 0, shop: 3 }
		];
		const held = new Map([['lot:1', { owner: 0, shop: null }]]);
		expect(heldLots(lots, held)).toEqual([
			{ owner: 0, shop: 3 },
			{ owner: 0, shop: null }
		]);
		expect(heldBusinesses([{ lots: [0, 1] }], held)).toEqual([{ lots: [0] }]);
		expect(heldLots(lots, new Map())).toBe(lots);
	});

	test('a scene or an aside: only a trade while trading goes on plays over the live table', () => {
		const trading = base({ phase: 'trading' });
		expect(isAside(trading, base({ phase: 'trading' }))).toBe(true);
		// trading ends, the builds open, the year pays, a new year deals: scenes
		expect(isAside(trading, base({ phase: 'building' }))).toBe(false);
		expect(isAside(base({ phase: 'building' }), base({ phase: 'dealing', year: 3 }))).toBe(false);
		expect(isAside(base({ phase: 'keeping' }), base({ phase: 'trading' }))).toBe(false);
		expect(isAside(trading, base({ phase: 'trading', year: 3 }))).toBe(false);
	});

	test('a story that moves the year on keeps showing the old year until its last step', () => {
		const businesses = [{ owner: 0, trade: 10, lots: [1, 2, 3], income: 40000 }];
		const was = base({ businesses });
		const now = base({
			businesses,
			year: 3,
			phase: 'dealing',
			history: [
				[1, 1, 1, 1],
				[40000, 0, 0, 0]
			]
		});
		const steps = storyFor(was, now, names)!.steps;
		expect(steps[0].hold?.year).toBe(2);
		expect(heldYear(3, new Map([['year', 2]]))).toBe(2);
		expect(heldYear(3, new Map())).toBe(3);
		const end = steps.at(-1)!;
		const reveal = end.parts.find((p) => p.kind === 'reveal' && p.keys.includes('year'))!;
		expect(reveal.at).toBeLessThan(end.ms);
	});
});

describe('sceneFor: the update a story tells', () => {
	const live = {
		pub: { phase: 'keeping' as 'keeping' | 'building', year: 2, kept: [false, false] },
		priv: { deeds: [4, 5] },
		legal: ['keep']
	};
	test('an update within a year shows as it is', () => {
		expect(sceneFor({ year: 2, kept: [true, true] }, { year: 2 }, live)).toBe(live);
	});
	test('an update that deals next year shows the year that ended, with nothing to do', () => {
		const s = sceneFor({ year: 1, kept: [true, true] }, { year: 2 }, live);
		expect(s.pub).toEqual({ phase: 'building', year: 1, kept: [true, true] });
		expect(s.priv).toEqual({ deeds: [] });
		expect(s.legal).toEqual([]);
	});
});

test('colourAside: the game names your colour on your card', () => {
	const s = colourAside(2, 'green');
	expect(s.aside).toBe(true);
	expect(s.steps.map((x) => [x.seat, x.title])).toEqual([[2, 'You are green']]);
});
