import { describe, expect, test } from 'bun:test';
import { TRADES } from '#lib/engine/quayside.js';
import { fateOf, lotLabel } from './table.logic.js';

describe('fateOf: what became of an offer of yours that vanished', () => {
	const to = { to: 2 };
	const seen = { timedOut: false, dealt: false, valid: true };
	test('a valid offer to one player that vanished with no deal was turned down', () => {
		expect(fateOf(to, seen)).toBe('refused');
	});
	test('running out of time, a deal, or no longer being possible are not refusals', () => {
		expect(fateOf(to, { ...seen, timedOut: true })).toBe('expired');
		expect(fateOf(to, { ...seen, dealt: true })).toBe('accepted');
		expect(fateOf(to, { ...seen, valid: false })).toBe('lapsed');
		expect(fateOf({ to: null }, seen)).toBe('lapsed');
	});
});

describe('a lot in words', () => {
	const c = { me: 0, name: (s: number) => ['You', 'Ada'][s], open: true };
	const at = (owner: number | null, shop: number | null) => ({ owner, shop }) as never;
	test('whose it is and what stands on it', () => {
		expect(lotLabel(0, at(null, null), c)).toMatch(/^Lot 1, .+, unowned, empty$/);
		expect(lotLabel(0, at(1, 0), c)).toEndWith(`, Ada's, ${TRADES[0].name} shop`);
	});
	test('a plan says whether it can still be taken back', () => {
		expect(lotLabel(0, at(0, null), { ...c, planned: 1 })).toEndWith('planned (tap to take back)');
		expect(lotLabel(0, at(0, null), { ...c, planned: 1, open: false })).toEndWith(
			'planned, sealed'
		);
	});
});
