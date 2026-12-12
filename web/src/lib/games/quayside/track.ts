/**
 * Where the year is, for the turn bar (`TurnBar` / `PhaseTrack`) and the reference card (M16):
 * keep deeds, trade, build & earn. Pure.
 */
import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
import type { Phase } from '#lib/engine/quayside.js';

export const YEAR_STEPS = ['Keep deeds', 'Trade', 'Build & earn'] as const;

/** Index of the active step in `YEAR_STEPS`, or `-1` when the game is finished. */
export function phaseStep(phase: Phase): number {
	switch (phase) {
		case 'dealing':
		case 'keeping':
			return 0;
		case 'drawing':
		case 'trading':
			return 1;
		case 'building':
			return 2;
		case 'finished':
			return -1;
	}
}

export function yearTrack(phase: Phase, paying = false): TrackPhase[] {
	if (phase === 'finished') return [];
	const at = paying ? 2 : phaseStep(phase);
	return YEAR_STEPS.map((label, i) => ({
		label,
		state: i < at ? 'done' : i === at ? 'now' : undefined
	}));
}
