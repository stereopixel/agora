import { describe, expect, test } from 'bun:test';
import type { Action, PublicView } from '#lib/engine/driftwake.js';
import { CREW_BASE, RULES, rewards } from './data.js';
import { describeMove } from './draft.js';
import { standing, stillStands } from './turn/standing.js';

const seat = (over: object = {}) => ({ credits: 8, shipParts: [] as number[], ...over });
const pub = (over: object = {}) =>
	({
		board: [0, 1],
		armory: [0, 1],
		crewRow: [{ card: 40, face: CREW_BASE }],
		mercRow: [],
		mercRound: 0,
		players: [seat(), seat()],
		proposals: [],
		negotiated: 0,
		negotiating: null,
		phase: 'planning',
		bonus: null,
		run: null,
		seq: 1,
		...over
	}) as unknown as PublicView;
const ctx = (p = pub()) => ({
	pub: p,
	me: 0,
	name: (s: number) => ['You', 'Ada'][s],
	face: () => null,
	objectives: []
});
const say = (a: Action, p = pub()) => describeMove(ctx(p), a);

describe('a contract taken alone (D4.3, D6.2)', () => {
	const j = RULES.contracts[0];
	const d = say({ type: 'solo', slot: 0 });

	test('names the contract, what it needs, the dice you roll and what it pays', () => {
		expect(d.title).toBe(`Take ${j.name} alone`);
		expect(d.lines[0]).toStartWith('Needs ');
		expect(d.lines.join(' ')).toContain(`Pays ${rewards(j)}.`);
		expect(d.confirm).toBe('Take it');
	});

	test('gives the odds of the dice: 1 hazard a die on average, 2 at worst (D1.6)', () => {
		const dice = RULES.contracts.findIndex((x) => x.dice === 2);
		const line = say({ type: 'solo', slot: 0 }, pub({ board: [dice] })).lines.join(' ');
		expect(line).toContain('2 hazard dice: 2 hazard on average, 4 at worst.');
	});
});

describe('spending', () => {
	test('a ship part says its price, what is left and the cards it adds (D9.1, D9.2)', () => {
		const m = RULES.shipParts[0];
		const text = say({ type: 'buyShipPart', slot: 0 }).lines.join(' ');
		expect(text).toContain(`Costs ${m.cost} Credits, leaving ${8 - m.cost}.`);
		expect(text).toContain('to your discard pile');
		expect(text).not.toContain('remove one');
	});

	test('a fifth ship part warns that one must go (D9.3)', () => {
		const full = pub({ players: [seat({ shipParts: [2, 3, 4, 5] }), seat()] });
		expect(say({ type: 'buyShipPart', slot: 0 }, full).lines.join(' ')).toContain(
			'All 4 sockets are full: you will remove one.'
		);
	});

	test('a contract swap is paid, except while staying at base (D4.1, D4.4)', () => {
		expect(say({ type: 'swapContract', slot: 0 }).lines[0]).toBe('Pay 1 Credits, leaving 7.');
		expect(say({ type: 'swapContract', slot: 0 }, pub({ phase: 'stayAtBase' })).lines[0]).toBe(
			'Free.'
		);
	});
});

describe('terms (D5)', () => {
	const shares = [
		{ seat: 1, prestige: 1, credits: 2, bonus: 0, dice: 0 },
		{ seat: 0, prestige: 0, credits: 3, bonus: 0, dice: 1 }
	];
	const p = pub({ negotiating: 0, proposals: [{ id: 9, from: 1, shares, accepted: [1] }] });

	test('agreeing shows whose terms and every share, yours as "You"', () => {
		const d = say({ type: 'accept', id: 9 }, p);
		expect(d.title).toBe('Agree to Ada’s terms');
		expect(d.lines).toContain('You: 3 Credits, 1 die.');
		expect(d.lines).toContain('Ada: 1 Prestige, 2 Credits.');
	});

	test('giving up says how many negotiations that uses (D4.3.1)', () => {
		expect(say({ type: 'giveUp' }, p).lines.join(' ')).toContain('1 of 2 negotiations');
	});
});

describe('a draft while others act', () => {
	const buy: Action = { type: 'buyShipPart', slot: 1 };
	const legal = [buy];

	test('stands while the move is legal and about the same thing', () => {
		const s = standing(pub(), buy);
		expect(stillStands(s, pub({ seq: 2 }), legal, buy)).toBe(true);
	});

	test('falls if another ship part turned up in that slot, or the move is gone', () => {
		const s = standing(pub(), buy);
		expect(stillStands(s, pub({ armory: [0, 7] }), legal, buy)).toBe(false);
		expect(stillStands(s, pub(), [], buy)).toBe(false);
	});

	test('terms being proposed stand while proposing is allowed', () => {
		const mine: Action = { type: 'propose', shares: [] };
		const p = pub({ negotiating: 0 });
		const other: Action = {
			type: 'propose',
			shares: [{ seat: 0, prestige: 0, credits: 0, bonus: 0, dice: 0 }]
		};
		expect(stillStands(standing(p, mine), p, [other], mine)).toBe(true);
		expect(stillStands(standing(p, mine), pub({ negotiating: 1 }), [other], mine)).toBe(false);
	});
});

describe('picking objectives (D2.4)', () => {
	const held = [0, 1, 2].map((id) => ({ card: 50 + id, id, met: false }));
	const d = describeMove(
		{ ...ctx(), objectives: held, offered: [50, 51, 52] },
		{ type: 'keepObjectives', drop: 52 }
	);
	const [a, b, c] = RULES.objectives;

	test('confirms what you keep, not only what goes back', () => {
		expect(d.title).toBe(`Keep ${a.name} and ${b.name}`);
		expect(d.lines).toContain(`${a.name}: ${a.text}`);
		expect(d.lines).toContain(`Put back ${c.name}.`);
		expect(d.confirm).toBe('Keep');
	});
});
