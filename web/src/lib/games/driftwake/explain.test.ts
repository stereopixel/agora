import { describe, expect, test } from 'bun:test';
import { RULES } from './data.js';
import { TILE_HELP, jobHelp, moduleHelp, shareHelp, supplyRows } from './explain.js';

describe('what hovering says', () => {
	test('a job: every requirement, the dice and what they risk, and the pay', () => {
		const j = RULES.jobs.find((x) => x.dice === 2)!;
		const text = jobHelp(j.id);
		expect(text).toContain(j.name);
		expect(text).toContain('Needs ');
		expect(text).toContain('2 peril dice');
		expect(text).toContain('Pays ');
	});

	test('a module: its text, the cards it adds and the ambitions its maker counts for', () => {
		const m = RULES.modules.find((x) => x.maker === 'halcyon')!;
		expect(moduleHelp(m.id)).toContain(m.text);
		expect(moduleHelp(m.id)).toContain('Halcyon Loyalist');
	});

	test('a share says who carries the dice (D6.2)', () => {
		expect(shareHelp({ seat: 0, renown: 1, scrip: 0, bonus: 0, dice: 2 })).toContain(
			'rolls 2 peril dice'
		);
		expect(shareHelp({ seat: 0, renown: 1, scrip: 0, bonus: 0, dice: 0 })).toContain('no dice');
	});

	test('the supply by kind, with how many it started with (D1.1)', () => {
		const rows = supplyRows([3, 0, 0, 0, 0, 0, 0]);
		expect(rows[0]).toEqual({ face: 0, name: 'Reactor', left: 3, of: 30 });
		expect(rows).toHaveLength(7);
	});

	test('every action tile has its words', () => {
		const ids = ['solo', 'negotiate', 'swap', 'dock', 'terms', 'module', 'hire', 'buy'];
		for (const id of [...ids, 'swapYard', 'clear']) expect(TILE_HELP[id]).toBeTruthy();
	});
});
