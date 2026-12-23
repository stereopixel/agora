import { describe, expect, test } from 'bun:test';
import { fateOf } from './table.logic.js';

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
