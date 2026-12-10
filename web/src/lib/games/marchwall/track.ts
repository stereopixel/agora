/**
 * Where the turn is, for the turn bar and the scoring card (M16 `PhaseTrack`): place a tile, send a
 * follower, score. Sending is a step of your own draft (the engine takes both in one move), so the
 * step lit is yours while you choose, and the first while anyone else plays. Pure.
 */
import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
import type { Phase } from '#lib/engine/marchwall.js';

export const STEPS = ['Place a tile', 'Send a follower', 'Score'] as const;

export function turnTrack(phase: Phase, move: 'place' | 'deploy' | null): TrackPhase[] {
	if (phase !== 'placing') return [];
	const at = move === 'deploy' ? 1 : 0;
	return STEPS.map((label, i) => ({
		label,
		state: i < at ? 'done' : i === at ? 'now' : undefined
	}));
}
