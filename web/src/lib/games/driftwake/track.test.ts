import { describe, expect, it } from 'bun:test';
import { phaseStep, turnTrack } from './track.js';

describe('turnTrack', () => {
	it('maps every in-turn phase to its step', () => {
		expect(phaseStep('planning')).toBe(0);
		expect(phaseStep('stayAtBase')).toBe(0);
		expect(phaseStep('negotiate')).toBe(1);
		expect(phaseStep('execute')).toBe(2);
		expect(phaseStep('rewards')).toBe(2);
		expect(phaseStep('refit')).toBe(2);
		expect(phaseStep('buying')).toBe(3);
		expect(phaseStep('objectives')).toBe(4);
		expect(phaseStep('setup')).toBe(-1);
		expect(phaseStep('keep')).toBe(-1);
		expect(phaseStep('over')).toBe(-1);
	});

	it('marks prior steps done and the active step now', () => {
		const t = turnTrack('buying');
		expect(t.map((p) => [p.label, p.state])).toEqual([
			['Plan', 'done'],
			['Terms', 'done'],
			['Mission', 'done'],
			['Buy', 'now'],
			['Claim', undefined]
		]);
	});

	it('hides the track at game over', () => {
		expect(turnTrack('over')).toEqual([]);
	});
});
