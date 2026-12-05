import { describe, expect, test } from 'bun:test';
import type { PublicView } from '#lib/engine/driftwake.js';
import { shipFacts } from './ship.js';

const seat = {
	prestige: 2,
	credits: 5,
	shipParts: [0],
	kinds: [3, 2, 2, 2, 0, 0, 1],
	crew: [1],
	claimed: [],
	hand: 4,
	draw: 6,
	discard: [0, 3],
	play: [],
	objectives: 2,
	handLimit: 5,
	netWorth: 11
};
const pub = (over: object = {}) =>
	({
		missionLeader: 0,
		mode: 'crew',
		players: [seat, seat],
		run: null,
		...over
	}) as unknown as PublicView;
const row = (p: PublicView, s: number, label: string) =>
	shipFacts(p, s).rows.find((r) => r.label === label)?.value;

describe('a ship, from public knowledge only', () => {
	test('counts the hand, deck and what is worth', () => {
		expect(row(pub(), 1, 'Hand')).toBe('4 of 5');
		expect(row(pub(), 1, 'Draw pile')).toBe('6');
		expect(row(pub(), 1, 'Net worth')).toBe('11');
		expect(row(pub(), 1, 'Objectives held')).toBe('2, face down');
	});

	test('lists the deck by kind, crew counted apart', () => {
		const d = shipFacts(pub(), 0).deck;
		expect(d.map((x) => `${x.n} ${x.name}`)).toContain('3 Reactor');
		expect(d.map((x) => x.name)).not.toContain('Damage 2');
		expect(d.at(-1)).toMatchObject({ name: 'Crew', n: 1 });
	});

	test('shows what you take part in during a contract, and the Mission Leader’s debts (D12.2)', () => {
		const run = {
			oweCredits: 3,
			owePrestige: 0,
			work: [{ seat: 0, actions: 2, blocks: 1, hazard: 3 }]
		};
		expect(row(pub({ run }), 0, 'Owed to hired hands')).toBe('3 Credits');
		expect(row(pub({ run }), 0, 'This contract')).toBe('2 Actions, 2 hazard unblocked');
		expect(row(pub({ run }), 1, 'Owed to hired hands')).toBeUndefined();
		expect(row(pub({ run }), 1, 'This contract')).toBeUndefined();
	});
});
