import { describe, expect, test } from 'bun:test';
import { phaseStep, YEAR_STEPS, yearTrack } from './track.js';

describe('quayside yearTrack', () => {
	test('maps each year phase to its step', () => {
		expect(phaseStep('dealing')).toBe(0);
		expect(phaseStep('keeping')).toBe(0);
		expect(phaseStep('drawing')).toBe(1);
		expect(phaseStep('trading')).toBe(1);
		expect(phaseStep('building')).toBe(2);
		expect(phaseStep('finished')).toBe(-1);
	});

	test('marks earlier steps done and current step now', () => {
		expect(yearTrack('keeping')).toEqual([
			{ label: YEAR_STEPS[0], state: 'now' },
			{ label: YEAR_STEPS[1], state: undefined },
			{ label: YEAR_STEPS[2], state: undefined }
		]);
		expect(yearTrack('trading')).toEqual([
			{ label: YEAR_STEPS[0], state: 'done' },
			{ label: YEAR_STEPS[1], state: 'now' },
			{ label: YEAR_STEPS[2], state: undefined }
		]);
		expect(yearTrack('building')).toEqual([
			{ label: YEAR_STEPS[0], state: 'done' },
			{ label: YEAR_STEPS[1], state: 'done' },
			{ label: YEAR_STEPS[2], state: 'now' }
		]);
	});

	test('holds on the final step while payout beats play, and clears at game over', () => {
		expect(yearTrack('keeping', true)[2].state).toBe('now');
		expect(yearTrack('finished')).toEqual([]);
	});
});
