/**
 * Where an evening is, for the turn bar (`TurnBar` / `PhaseTrack`) and the Play page of the
 * rulebook (`StepCards`). Pure.
 */
import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
import type { PhaseName } from '#lib/engine/taproom.js';

export const EVENING_STEPS = ['Bonus', 'Draw', 'Dice', 'Plan', 'Serve'] as const;

/** Index of the active step in `EVENING_STEPS`, or `-1` outside an evening. */
export function phaseStep(phase: PhaseName): number {
	switch (phase) {
		case 'bonus':
			return 0;
		case 'draw':
			return 1;
		case 'roll':
		case 'draft':
			return 2;
		case 'plan':
			return 3;
		case 'serve':
			return 4;
		case 'setup':
		case 'opening':
		case 'scoring':
		case 'over':
			return -1;
	}
}

export function eveningTrack(phase: PhaseName): TrackPhase[] {
	if (phase === 'over') return [];
	const at = phaseStep(phase);
	return EVENING_STEPS.map((label, i) => ({
		label,
		state: at < 0 ? undefined : i < at ? 'done' : i === at ? 'now' : undefined
	}));
}
