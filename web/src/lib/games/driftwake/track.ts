/**
 * Where a Driftwake turn is, for the turn bar (`TurnBar` / `PhaseTrack`) and the Play page of
 * the rulebook (`StepCards`). Pure.
 */
import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
import type { PhaseName } from '#lib/engine/driftwake.js';

export const TURN_STEPS = ['Plan', 'Terms', 'Mission', 'Buy', 'Claim'] as const;

/** Index of the active step in `TURN_STEPS`, or `-1` outside a turn. */
export function phaseStep(phase: PhaseName): number {
	switch (phase) {
		case 'planning':
		case 'stayAtBase':
			return 0;
		case 'negotiate':
			return 1;
		case 'execute':
		case 'rewards':
		case 'refit':
			return 2;
		case 'buying':
			return 3;
		case 'objectives':
			return 4;
		case 'setup':
		case 'keep':
		case 'over':
			return -1;
	}
}

export function turnTrack(phase: PhaseName): TrackPhase[] {
	if (phase === 'over') return [];
	const at = phaseStep(phase);
	return TURN_STEPS.map((label, i) => ({
		label,
		state: at < 0 ? undefined : i < at ? 'done' : i === at ? 'now' : undefined
	}));
}
