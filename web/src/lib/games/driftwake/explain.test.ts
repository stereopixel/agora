import { describe, expect, test } from 'bun:test';
import { RULES } from './data.js';
import { contractHelp, supplyRows } from './explain.js';

describe('what hovering says', () => {
	test('a contract: every requirement, the dice and what they risk, and the pay', () => {
		const j = RULES.contracts.find((x) => x.dice === 2)!;
		const text = contractHelp(j.id);
		expect(text).toContain(j.name);
		expect(text).toContain('Needs ');
		expect(text).toContain('2 hazard dice');
		expect(text).toContain('Pays ');
	});

	test('the supply by kind, with how many it started with (D1.1)', () => {
		const rows = supplyRows([3, 0, 0, 0, 0, 0, 0]);
		expect(rows[0]).toEqual({ face: 0, name: 'Reactor', left: 3, of: 30 });
		expect(rows).toHaveLength(7);
	});
});
