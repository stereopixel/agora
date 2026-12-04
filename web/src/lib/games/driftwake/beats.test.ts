import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/driftwake.js';
import { happened, perilOf, pills } from './beats.js';
import { RULES } from './data.js';

describe('happened', () => {
	test('a roll is a beat; an empty roll is not', () => {
		const h = happened([
			{ type: 'rolled', seat: 1, dice: [2, 0] },
			{ type: 'rolled', seat: 2, dice: [] }
		]);
		expect(h.beats).toEqual([{ kind: 'roll', seat: 1, dice: [2, 0] }]);
		expect(perilOf([2, 0, 1])).toBe(3);
	});

	test('a job result gathers what each seat got and lost', () => {
		const events: Event[] = [
			{ type: 'played', seat: 0, face: 0, kind: 'reactor' },
			{ type: 'done', job: 4, success: true },
			{ type: 'paid', seat: 0, renown: 2, scrip: 3 },
			{ type: 'paid', seat: 1, renown: 0, scrip: 1 },
			{ type: 'peril', seat: 1, lost: 1 },
			{ type: 'peril', seat: 0, lost: 0 }
		];
		const h = happened(events);
		expect(h.beats).toEqual([
			{
				kind: 'result',
				job: 4,
				success: true,
				rows: [
					{ seat: 0, renown: 2, scrip: 3, lost: 0 },
					{ seat: 1, renown: 0, scrip: 1, lost: 1 }
				]
			}
		]);
		expect(h.gains.get(0)).toEqual([
			{ what: 'renown', n: 2 },
			{ what: 'scrip', n: 3 }
		]);
		// +0 Renown −1 to peril, +1 Scrip
		expect(h.gains.get(1)).toEqual([
			{ what: 'renown', n: -1 },
			{ what: 'scrip', n: 1 }
		]);
	});

	test('a failed job with nothing paid still shows its peril', () => {
		const h = happened([
			{ type: 'done', job: 2, success: false },
			{ type: 'peril', seat: 0, lost: 2 }
		]);
		expect(h.beats[0]).toEqual({
			kind: 'result',
			job: 2,
			success: false,
			rows: [{ seat: 0, renown: 0, scrip: 0, lost: 2 }]
		});
	});

	test('holding dock, a paid swap and claims move Scrip and Renown', () => {
		const h = happened([
			{ type: 'swappedJob', seat: 0, job: 1, paid: true },
			{ type: 'heldDock', seat: 0 },
			{ type: 'swappedJob', seat: 0, job: 2, paid: false },
			{ type: 'claimed', seat: 2, ambition: 5 },
			{ type: 'claimed', seat: 2, ambition: 7 }
		]);
		// −1 then +1: no change, no pill.
		expect(h.gains.has(0)).toBe(false);
		expect(h.gains.get(2)).toEqual([{ what: 'renown', n: 2 }]);
		expect(h.beats).toEqual([
			{ kind: 'claimed', seat: 2, ambition: 5 },
			{ kind: 'claimed', seat: 2, ambition: 7 }
		]);
	});

	test('pay after a new turn does not join an old result', () => {
		const h = happened([
			{ type: 'done', job: 2, success: true },
			{ type: 'turn', seat: 1, turn: 3 },
			{ type: 'paid', seat: 1, renown: 1, scrip: 0 }
		]);
		expect(h.beats).toEqual([{ kind: 'result', job: 2, success: true, rows: [] }]);
	});

	test('buying a module is one beat, and the Scrip spent shows with the pills, not the pay', () => {
		const h = happened([
			{ type: 'bought', seat: 1, module: 0, crew: null },
			{ type: 'installed', seat: 1, module: 0 }
		]);
		const cost = RULES.modules[0].cost;
		expect(h.beats).toEqual([{ kind: 'got', seat: 1, how: 'bought', card: { module: 0 }, cost }]);
		expect(h.gains.size).toBe(0);
		expect(pills(h).get(1)).toEqual([{ what: 'scrip', n: -cost }]);
	});

	test('a bonus module or crew card costs nothing', () => {
		const h = happened(
			[
				{ type: 'installed', seat: 0, module: 2 },
				{ type: 'bought', seat: 0, module: null, crew: 1 }
			],
			0
		);
		expect(h.beats).toEqual([
			{ kind: 'got', seat: 0, how: 'installed', card: { module: 2 }, cost: 0 },
			{ kind: 'got', seat: 0, how: 'took', card: { crew: 1 }, cost: 0 }
		]);
		expect(pills(h).size).toBe(0);
	});

	test('a bought crew card is paid for; a hired hand is a beat of its own', () => {
		const h = happened([
			{ type: 'bought', seat: 2, module: null, crew: 0 },
			{ type: 'hired', seat: 0, face: 1 }
		]);
		expect(h.beats.map((b) => b.kind === 'got' && b.how)).toEqual(['bought', 'hired']);
		expect(pills(h).get(2)).toEqual([{ what: 'scrip', n: -RULES.crew[0].cost }]);
	});

	test('cards played make a pill each, counted by face, after pay and spending', () => {
		const h = happened([
			{ type: 'paid', seat: 1, renown: 0, scrip: 2 },
			{ type: 'played', seat: 1, face: 0, kind: 'reactor' },
			{ type: 'played', seat: 1, face: 0, kind: 'reactor' },
			{ type: 'played', seat: 1, face: 1, kind: 'thruster' }
		]);
		expect(h.beats).toEqual([]);
		expect(pills(h).get(1)).toEqual([
			{ what: 'scrip', n: 2 },
			{ what: 'card', n: 2, face: 0 },
			{ what: 'card', n: 1, face: 1 }
		]);
	});
});
