import { describe, expect, test } from 'bun:test';
import type { Action, PublicView } from '#lib/engine/driftwake.js';
import { CREW_BASE, RULES, rewards } from './data.js';
import { describeMove } from './draft.js';
import { standing, stillStands } from './turn/standing.js';

const seat = (over: object = {}) => ({ scrip: 8, modules: [] as number[], ...over });
const pub = (over: object = {}) =>
	({
		board: [0, 1],
		yard: [0, 1],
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
	ambitions: []
});
const say = (a: Action, p = pub()) => describeMove(ctx(p), a);

describe('a job taken alone (D4.3, D6.2)', () => {
	const j = RULES.jobs[0];
	const d = say({ type: 'solo', slot: 0 });

	test('names the job, what it needs, the dice you roll and what it pays', () => {
		expect(d.title).toBe(`Take ${j.name} alone`);
		expect(d.lines[0]).toStartWith('Needs ');
		expect(d.lines.join(' ')).toContain(`Pays ${rewards(j)}.`);
		expect(d.confirm).toBe('Take it');
	});

	test('gives the odds of the dice: 1 peril a die on average, 2 at worst (D1.6)', () => {
		const dice = RULES.jobs.findIndex((x) => x.dice === 2);
		const line = say({ type: 'solo', slot: 0 }, pub({ board: [dice] })).lines.join(' ');
		expect(line).toContain('2 peril dice: 2 peril on average, 4 at worst.');
	});
});

describe('spending', () => {
	test('a module says its price, what is left and the cards it adds (D9.1, D9.2)', () => {
		const m = RULES.modules[0];
		const text = say({ type: 'buyModule', slot: 0 }).lines.join(' ');
		expect(text).toContain(`Costs ${m.cost} Scrip, leaving ${8 - m.cost}.`);
		expect(text).toContain('to your discard pile');
		expect(text).not.toContain('remove one');
	});

	test('a fifth module warns that one must go (D9.3)', () => {
		const full = pub({ players: [seat({ modules: [2, 3, 4, 5] }), seat()] });
		expect(say({ type: 'buyModule', slot: 0 }, full).lines.join(' ')).toContain(
			'All 4 sockets are full: you will remove one.'
		);
	});

	test('a job swap is paid, except while holding dock (D4.1, D4.4)', () => {
		expect(say({ type: 'swapJob', slot: 0 }).lines[0]).toBe('Pay 1 Scrip, leaving 7.');
		expect(say({ type: 'swapJob', slot: 0 }, pub({ phase: 'holdDock' })).lines[0]).toBe('Free.');
	});
});

describe('terms (D5)', () => {
	const shares = [
		{ seat: 1, renown: 1, scrip: 2, bonus: 0, dice: 0 },
		{ seat: 0, renown: 0, scrip: 3, bonus: 0, dice: 1 }
	];
	const p = pub({ negotiating: 0, proposals: [{ id: 9, from: 1, shares, accepted: [1] }] });

	test('agreeing shows whose terms and every share, yours as "You"', () => {
		const d = say({ type: 'accept', id: 9 }, p);
		expect(d.title).toBe('Agree to Ada’s terms');
		expect(d.lines).toContain('You: 3 Scrip, 1 die.');
		expect(d.lines).toContain('Ada: 1 Renown, 2 Scrip.');
	});

	test('giving up says how many negotiations that uses (D4.3.1)', () => {
		expect(say({ type: 'giveUp' }, p).lines.join(' ')).toContain('1 of 2 negotiations');
	});
});

describe('a draft while others act', () => {
	const buy: Action = { type: 'buyModule', slot: 1 };
	const legal = [buy];

	test('stands while the move is legal and about the same thing', () => {
		const s = standing(pub(), buy);
		expect(stillStands(s, pub({ seq: 2 }), legal, buy)).toBe(true);
	});

	test('falls if another module turned up in that slot, or the move is gone', () => {
		const s = standing(pub(), buy);
		expect(stillStands(s, pub({ yard: [0, 7] }), legal, buy)).toBe(false);
		expect(stillStands(s, pub(), [], buy)).toBe(false);
	});

	test('terms being proposed stand while proposing is allowed', () => {
		const mine: Action = { type: 'propose', shares: [] };
		const p = pub({ negotiating: 0 });
		const other: Action = {
			type: 'propose',
			shares: [{ seat: 0, renown: 0, scrip: 0, bonus: 0, dice: 0 }]
		};
		expect(stillStands(standing(p, mine), p, [other], mine)).toBe(true);
		expect(stillStands(standing(p, mine), pub({ negotiating: 1 }), [other], mine)).toBe(false);
	});
});

describe('picking ambitions (D2.4)', () => {
	const held = [0, 1, 2].map((id) => ({ card: 50 + id, id, met: false }));
	const d = describeMove(
		{ ...ctx(), ambitions: held, offered: [50, 51, 52] },
		{ type: 'keepAmbitions', drop: 52 }
	);
	const [a, b, c] = RULES.ambitions;

	test('confirms what you keep, not only what goes back', () => {
		expect(d.title).toBe(`Keep ${a.name} and ${b.name}`);
		expect(d.lines).toContain(`${a.name}: ${a.text}`);
		expect(d.lines).toContain(`Put back ${c.name}.`);
		expect(d.confirm).toBe('Keep');
	});
});
