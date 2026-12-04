import { describe, expect, test } from 'bun:test';
import { urgency } from './urgency.js';

describe('how loudly the prompt asks', () => {
	const m = { tone: 'turn' as const, busy: false, open: true };
	test('your open turn pulses a few times, anything that must be answered keeps on', () => {
		expect(urgency(m)).toBe('open');
		expect(urgency({ ...m, open: false })).toBe('urgent');
		expect(urgency({ ...m, tone: 'wait' })).toBeUndefined();
		expect(urgency({ ...m, busy: true })).toBeUndefined();
	});
});
