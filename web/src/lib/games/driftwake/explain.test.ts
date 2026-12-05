import { describe, expect, test } from 'bun:test';
import { RULES } from './data.js';
import { TILE_HELP, contractHelp, shipPartHelp, shareHelp, supplyRows } from './explain.js';

describe('what hovering says', () => {
	test('a contract: every requirement, the dice and what they risk, and the pay', () => {
		const j = RULES.contracts.find((x) => x.dice === 2)!;
		const text = contractHelp(j.id);
		expect(text).toContain(j.name);
		expect(text).toContain('Needs ');
		expect(text).toContain('2 hazard dice');
		expect(text).toContain('Pays ');
	});

	test('a ship part: its text, the cards it adds and the objectives its maker counts for', () => {
		const m = RULES.shipParts.find((x) => x.maker === 'halcyon')!;
		expect(shipPartHelp(m.id)).toContain(m.text);
		expect(shipPartHelp(m.id)).toContain('Halcyon Loyalist');
	});

	test('a share says who carries the dice (D6.2)', () => {
		expect(shareHelp({ seat: 0, prestige: 1, credits: 0, bonus: 0, dice: 2 })).toContain(
			'rolls 2 hazard dice'
		);
		expect(shareHelp({ seat: 0, prestige: 1, credits: 0, bonus: 0, dice: 0 })).toContain('no dice');
	});

	test('the supply by kind, with how many it started with (D1.1)', () => {
		const rows = supplyRows([3, 0, 0, 0, 0, 0, 0]);
		expect(rows[0]).toEqual({ face: 0, name: 'Reactor', left: 3, of: 30 });
		expect(rows).toHaveLength(7);
	});

	test('every action tile has its words', () => {
		const ids = ['solo', 'negotiate', 'swap', 'base', 'terms', 'shipPart', 'hire', 'buy'];
		for (const id of [...ids, 'swapArmory', 'clear']) expect(TILE_HELP[id]).toBeTruthy();
	});
});
