import { describe, expect, test } from 'bun:test';
import type { Offer } from '#lib/engine/quayside.js';
import type { Payout } from './beats.svelte.js';
import { beatCues, cuesFor, type Heard } from './sounds.js';

const lots = (owners: (number | null)[]) => owners.map((owner) => ({ owner, shop: null }));
const view = (o: Partial<Heard> = {}): Heard => ({
	seats: 3,
	year: 0,
	lots: lots([null, null, null]),
	shops: [0, 0, 0],
	offers: [],
	deals: [],
	outcome: null,
	...o
});
const offer = (id: number, from: number, to: number | null) =>
	({ id, from, to, give: {}, take: {} }) as unknown as Offer;
const ids = (cs: { id: string }[]) => cs.map((c) => c.id);

describe('cuesFor', () => {
	test('the first view and a game that went back are silent', () => {
		expect(cuesFor(null, view({ shops: [1, 0, 0] }), 0)).toEqual([]);
		expect(cuesFor(view({ year: 2 }), view({ year: 1 }), 0)).toEqual([]);
	});

	test('a shop sounds as a piece: yours full, others quieter and panned', () => {
		const [mine] = cuesFor(view(), view({ shops: [1, 0, 0] }), 0);
		const [theirs] = cuesFor(view(), view({ shops: [0, 0, 1] }), 0);
		expect(mine).toMatchObject({ id: 'piece.place', gain: 1, pan: 0 });
		expect(theirs.gain).toBeLessThan(1);
		expect(theirs.pan).not.toBe(0);
	});

	test('sealed builds opening together are one reveal', () => {
		const out = cuesFor(view(), view({ shops: [1, 2, 0] }), 0);
		expect(ids(out)).toEqual(['quayside.reveal', 'piece.place', 'piece.place']);
	});

	test("an offer to you or to anyone sounds; your own and others' private ones do not", () => {
		const at = (o: Offer) => ids(cuesFor(view(), view({ offers: [o] }), 0));
		expect(at(offer(1, 1, 0))).toEqual(['quayside.offer']);
		expect(at(offer(2, 1, null))).toEqual(['quayside.offer']);
		expect(at(offer(3, 0, 1))).toEqual([]);
		expect(at(offer(4, 1, 2))).toEqual([]);
	});

	test('a deal struck, deeds kept, a new year', () => {
		const deal = { year: 0, offer: offer(1, 2, 0) };
		expect(ids(cuesFor(view(), view({ deals: [deal] }), 0))).toEqual(['quayside.deal']);
		expect(ids(cuesFor(view(), view({ lots: lots([0, 1, null]) }), 0))).toEqual(['card.flip']);
		expect(ids(cuesFor(view(), view({ year: 1 }), 0))).toEqual(['quayside.year']);
	});

	test('the end: a win for the winner, a loss for the rest, and nothing else', () => {
		const outcome = [
			{ seat: 1, score: 9, rank: 1 },
			{ seat: 0, score: 5, rank: 2 },
			{ seat: 2, score: 1, rank: 3 }
		];
		const end = view({ outcome, shops: [1, 0, 0] });
		expect(ids(cuesFor(view(), end, 1))).toEqual(['ui.win']);
		expect(ids(cuesFor(view(), end, 0))).toEqual(['ui.lose']);
	});
});

describe('beatCues', () => {
	const payout = (paid: number[]): Payout => ({ kind: 'payout', year: 1, paid, best: [] });

	test('coins land with the card: the top earner hears two, others one quieter', () => {
		expect(beatCues(payout([5, 1, 0]), 0)).toHaveLength(2);
		expect(beatCues(payout([5, 1, 0]), 1)).toHaveLength(1);
		expect(beatCues(payout([0, 0, 0]), 1)).toEqual([]);
		expect(beatCues(payout([5, 0, 0]), 1)[0].gain).toBeLessThan(1);
	});
});
