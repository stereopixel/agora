/**
 * Where the turn is, for the turn bar and the faction card (M16 `PhaseTrack`): the three phases,
 * the current phase's steps in the words of the faction's guide, the engine's step lit, and on the
 * Eyrie's Day the Edict's columns. Read from the public view only.
 */
import type { TrackPhase, TrackState } from '#lib/design/table/PhaseTrack.svelte';
import type { PublicView, Stage, Turn } from '#lib/engine/briarwood.js';
import { COLUMNS } from './data.js';
import { guideFor, phaseOf } from './faction.js';

const ORDER = ['dawn', 'day', 'dusk'] as const;
const COLUMN_NAME = { recruit: 'Recruit', move: 'Move', battle: 'Battle', build: 'Build' };

/** Where the engine's steps don't start with the guide's first. */
const OFFSET: Record<string, number> = { 'corvid dawn': -1, 'cult dusk': 1, 'duchy dusk': 1 };

/** The step being played within the phase: its index, or past the last when all are behind. */
function stepAt(pub: PublicView, stage: Stage, turn: Turn, titles: string[]): number {
	switch (stage.type) {
		case 'dawnStart':
		case 'dayStart':
		case 'duskStart':
			return 0;
		case 'dawnFree':
			return titles.length;
		case 'dawn':
		case 'dusk':
			return Math.min(
				stage.step + (OFFSET[`${pub.players[turn.seat]?.faction} ${stage.type}`] ?? 0),
				titles.length - 1
			);
		case 'day':
			// the Duchy's Day has three steps of its own (UW10.5)
			if (pub.duchy && pub.players[turn.seat]?.faction === 'duchy') return pub.duchy.step;
			// crafting comes first where the faction crafts by day
			return titles[0] === 'Craft' ? (turn.crafting ? 0 : 1) : 0;
	}
}

const mark = (i: number, at: number): TrackState =>
	i < at ? 'done' : i === at ? 'now' : undefined;

export function turnTrack(pub: PublicView): TrackPhase[] {
	const turn = pub.turn;
	if (pub.phase.type !== 'playing' || !turn) return [];
	const guide = guideFor(pub, turn.seat);
	if (!guide) return [];
	const phase = ORDER.indexOf(phaseOf(turn.stage));
	return guide.phases.map((p, i) => {
		const state = mark(i, phase);
		if (state !== 'now') return { label: p.name, state };
		const titles = p.steps.map((s) => s.title);
		const at = stepAt(pub, turn.stage, turn, titles);
		return {
			label: p.name,
			state,
			steps: titles.map((label, k) => ({
				label,
				state: mark(k, at),
				parts:
					guide.faction === 'eyrie' && label === 'Carry out the Edict' && k === at
						? COLUMNS.map((c, j) => ({
								label: COLUMN_NAME[c],
								state:
									j < turn.column
										? 'done'
										: j === turn.column && turn.todo.length
											? 'now'
											: undefined
							}))
						: undefined
			}))
		};
	});
}
