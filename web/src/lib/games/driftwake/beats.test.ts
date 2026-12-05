import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/driftwake.js';
import { happened, hazardOf, pills } from './beats.js';
import { RULES } from './data.js';

describe('happened', () => {
	test('a roll is a beat; an empty roll is not', () => {
		const h = happened([
			{ type: 'rolled', seat: 1, dice: [2, 0] },
			{ type: 'rolled', seat: 2, dice: [] }
		]);
		expect(h.beats).toEqual([{ kind: 'roll', seat: 1, dice: [2, 0] }]);
		expect(hazardOf([2, 0, 1])).toBe(3);
	});

	test('a contract result gathers what each seat got and lost', () => {
		const events: Event[] = [
			{ type: 'played', seat: 0, face: 0, kind: 'reactor' },
			{ type: 'done', contract: 4, success: true },
			{ type: 'paid', seat: 0, prestige: 2, credits: 3 },
			{ type: 'paid', seat: 1, prestige: 0, credits: 1 },
			{ type: 'hazard', seat: 1, lost: 1 },
			{ type: 'hazard', seat: 0, lost: 0 }
		];
		const h = happened(events);
		expect(h.beats).toEqual([
			{
				kind: 'result',
				contract: 4,
				success: true,
				rows: [
					{ seat: 0, prestige: 2, credits: 3, lost: 0 },
					{ seat: 1, prestige: 0, credits: 1, lost: 1 }
				]
			}
		]);
		expect(h.gains.get(0)).toEqual([
			{ what: 'prestige', n: 2 },
			{ what: 'credits', n: 3 }
		]);
		// +0 Prestige −1 to hazard, +1 Credits
		expect(h.gains.get(1)).toEqual([
			{ what: 'prestige', n: -1 },
			{ what: 'credits', n: 1 }
		]);
	});

	test('a failed contract with nothing paid still shows its hazard', () => {
		const h = happened([
			{ type: 'done', contract: 2, success: false },
			{ type: 'hazard', seat: 0, lost: 2 }
		]);
		expect(h.beats[0]).toEqual({
			kind: 'result',
			contract: 2,
			success: false,
			rows: [{ seat: 0, prestige: 0, credits: 0, lost: 2 }]
		});
	});

	test('staying at base, a paid swap and claims move Credits and Prestige', () => {
		const h = happened([
			{ type: 'swappedContract', seat: 0, contract: 1, paid: true },
			{ type: 'stayedAtBase', seat: 0 },
			{ type: 'swappedContract', seat: 0, contract: 2, paid: false },
			{ type: 'claimed', seat: 2, objective: 5 },
			{ type: 'claimed', seat: 2, objective: 7 }
		]);
		// −1 then +1: no change, no pill.
		expect(h.gains.has(0)).toBe(false);
		expect(h.gains.get(2)).toEqual([{ what: 'prestige', n: 2 }]);
		expect(h.beats).toEqual([
			{ kind: 'claimed', seat: 2, objective: 5 },
			{ kind: 'claimed', seat: 2, objective: 7 }
		]);
	});

	test('pay after a new turn does not join an old result', () => {
		const h = happened([
			{ type: 'done', contract: 2, success: true },
			{ type: 'turn', seat: 1, turn: 3 },
			{ type: 'paid', seat: 1, prestige: 1, credits: 0 }
		]);
		expect(h.beats).toEqual([{ kind: 'result', contract: 2, success: true, rows: [] }]);
	});

	test('buying a ship part is one beat, and the Credits spent shows with the pills, not the pay', () => {
		const h = happened([
			{ type: 'bought', seat: 1, shipPart: 0, crew: null },
			{ type: 'installed', seat: 1, shipPart: 0 }
		]);
		const cost = RULES.shipParts[0].cost;
		expect(h.beats).toEqual([{ kind: 'got', seat: 1, how: 'bought', card: { shipPart: 0 }, cost }]);
		expect(h.gains.size).toBe(0);
		expect(pills(h).get(1)).toEqual([{ what: 'credits', n: -cost }]);
	});

	test('a bonus ship part or crew card costs nothing', () => {
		const h = happened(
			[
				{ type: 'installed', seat: 0, shipPart: 2 },
				{ type: 'bought', seat: 0, shipPart: null, crew: 1 }
			],
			0
		);
		expect(h.beats).toEqual([
			{ kind: 'got', seat: 0, how: 'installed', card: { shipPart: 2 }, cost: 0 },
			{ kind: 'got', seat: 0, how: 'took', card: { crew: 1 }, cost: 0 }
		]);
		expect(pills(h).size).toBe(0);
	});

	test('a bought crew card is paid for; a hired hand is a beat of its own', () => {
		const h = happened([
			{ type: 'bought', seat: 2, shipPart: null, crew: 0 },
			{ type: 'hired', seat: 0, face: 1 }
		]);
		expect(h.beats.map((b) => b.kind === 'got' && b.how)).toEqual(['bought', 'hired']);
		expect(pills(h).get(2)).toEqual([{ what: 'credits', n: -RULES.crew[0].cost }]);
	});

	test('cards played make a pill each, counted by face, after pay and spending', () => {
		const h = happened([
			{ type: 'paid', seat: 1, prestige: 0, credits: 2 },
			{ type: 'played', seat: 1, face: 0, kind: 'reactor' },
			{ type: 'played', seat: 1, face: 0, kind: 'reactor' },
			{ type: 'played', seat: 1, face: 1, kind: 'thruster' }
		]);
		expect(h.beats).toEqual([]);
		expect(pills(h).get(1)).toEqual([
			{ what: 'credits', n: 2 },
			{ what: 'card', n: 2, face: 0 },
			{ what: 'card', n: 1, face: 1 }
		]);
	});
});
