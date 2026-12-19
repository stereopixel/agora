import { describe, expect, test } from 'bun:test';
import { EVENING_STEPS, eveningTrack, phaseStep } from './track.js';

describe('taproom track', () => {
	test('maps active evening phases to steps in order', () => {
		expect(phaseStep('bonus')).toBe(0);
		expect(phaseStep('draw')).toBe(1);
		expect(phaseStep('roll')).toBe(2);
		expect(phaseStep('draft')).toBe(2);
		expect(phaseStep('plan')).toBe(3);
		expect(phaseStep('serve')).toBe(4);
		expect(phaseStep('setup')).toBe(-1);
		expect(phaseStep('over')).toBe(-1);
	});

	test('lights current step and marks earlier ones done', () => {
		const track = eveningTrack('plan');
		expect(track).toHaveLength(EVENING_STEPS.length);
		expect(track.map((p) => p.state)).toEqual(['done', 'done', 'done', 'now', undefined]);
		expect(eveningTrack('over')).toEqual([]);
	});
});
