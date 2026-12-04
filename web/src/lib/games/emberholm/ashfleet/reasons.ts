/**
 * Why an Ashfleet button can't be used now, said the same way everywhere (the City sheet, the
 * compact city on your mat): improving a track, a palisade, raising and using guards, playing a
 * progress card. Each returns null when the engine lists the move as legal, else a short reason.
 * Pure: everything comes in through `AshCtx`.
 */
import {
	ASH_COSTS,
	MAX_LEVEL,
	PALISADES,
	TRACKS,
	TRACK_GOOD,
	type AshAction,
	type Guard,
	type Progress,
	type Track
} from '#lib/engine/ashfleet.js';
import { affords, countsText, type Counts, type PublicView } from '#lib/engine/emberholm.js';

export interface AshCtx {
	pub: PublicView;
	me: number;
	have: Counts;
	busy: boolean;
	myTurn: boolean;
	/** The Ashfleet moves the engine lists for you. */
	moves: AshAction[];
}

const view = (c: AshCtx) => c.pub.ashfleet!;

/** On your turn, after the roll, not mid-send: else why not. */
export function turnWhy(c: AshCtx): string | null {
	if (!c.myTurn) return 'On your turn';
	if (c.pub.phase !== 'main') return 'After the roll';
	if (c.busy) return 'One moment';
	return null;
}

/** What the next level of `t` costs you (A3.1; Hoist takes one off). */
export function improveCost(c: AshCtx, t: Track): Counts {
	const v = view(c);
	const cost = [0, 0, 0, 0, 0, 0, 0, 0];
	const level = v.players[c.me].levels[TRACKS.indexOf(t)];
	cost[TRACK_GOOD[t]] = Math.max(0, level + 1 - (v.hoist ? 1 : 0));
	return cost;
}

export function improveWhy(c: AshCtx, t: Track): string | null {
	if (!c.busy && c.moves.some((a) => a.type === 'improve' && a.track === t)) return null;
	const level = view(c).players[c.me].levels[TRACKS.indexOf(t)];
	if (level >= MAX_LEVEL) return 'Complete';
	const w = turnWhy(c);
	if (w) return w;
	if (!c.pub.buildings.some((b) => b?.owner === c.me && b.city)) return 'Needs a city';
	const cost = improveCost(c, t);
	if (!affords(c.have, cost)) return `Need ${countsText(cost)}`;
	if (level >= 3) return 'Needs a city without a metropolis';
	return 'Not now';
}

/** Your palisades out (A4.2). */
export function palisadesOut(c: AshCtx): number {
	return view(c).palisades.filter((p, k) => p && c.pub.buildings[k]?.owner === c.me).length;
}

export function palisadeWhy(c: AshCtx): string | null {
	if (!c.busy && c.moves.some((a) => a.type === 'palisade')) return null;
	if (palisadesOut(c) >= PALISADES) return `All ${PALISADES} placed`;
	const w = turnWhy(c);
	if (w) return w;
	if (!affords(c.have, ASH_COSTS.palisade)) return `Need ${countsText(ASH_COSTS.palisade)}`;
	return 'Needs a city without one';
}

/** Your guards out, by corner. */
export function guardsOf(c: AshCtx): { g: Guard; c: number }[] {
	return view(c).guards.flatMap((g, k) => (g && g.owner === c.me ? [{ g, c: k }] : []));
}
const ofRank = (c: AshCtx, rank: number) => guardsOf(c).filter((x) => x.g.rank === rank).length;

export function raiseWhy(c: AshCtx): string | null {
	if (!c.busy && c.moves.some((a) => a.type === 'raise')) return null;
	const w = turnWhy(c);
	if (w) return w;
	if (ofRank(c, 1) >= 2) return 'Both militia are out';
	if (!affords(c.have, ASH_COSTS.guard)) return `Need ${countsText(ASH_COSTS.guard)}`;
	return 'No empty corner on your roads';
}

export type GuardAct = 'activate' | 'promote' | 'move' | 'chase';

/** Why the guard on corner `at` can't do `what` now (A5). */
export function guardWhy(c: AshCtx, at: number, g: Guard, what: GuardAct): string | null {
	const listed = (type: AshAction['type']) =>
		!c.busy &&
		c.moves.some(
			(a) =>
				a.type === type &&
				(('corner' in a && a.corner === at) || ('from' in a && (a as { from: number }).from === at))
		);
	if (listed(what)) return null;
	const v = view(c);
	if (what === 'activate') {
		if (g.active) return 'Already active';
		return (
			turnWhy(c) ??
			(affords(c.have, ASH_COSTS.activate) ? 'Not now' : `Need ${countsText(ASH_COSTS.activate)}`)
		);
	}
	if (what === 'promote') {
		if (g.rank >= 3) return 'Top rank';
		const w = turnWhy(c);
		if (w) return w;
		if (g.rank === 2 && v.players[c.me].levels[1] < 3) return 'Needs Politics level 3';
		if (ofRank(c, g.rank + 1) >= 2) return 'Both of the next rank are out';
		if (!affords(c.have, ASH_COSTS.promote)) return `Need ${countsText(ASH_COSTS.promote)}`;
		return 'Once a turn per guard';
	}
	if (!g.active) return 'Activate it first';
	const w = turnWhy(c);
	if (w) return w;
	if (v.fresh.includes(at)) return 'Activated this turn: acts from your next';
	return what === 'move' ? 'Nowhere to go on your roads' : 'Not beside the robber';
}

/** Why a held progress card can't be played now. */
export function cardWhy(c: AshCtx, card: number, kind: Progress | null): string | null {
	if (!c.busy && c.moves.some((a) => a.type === 'use' && a.card === card)) return null;
	if (!c.myTurn) return 'On your turn';
	if (kind === 'augury') return 'Before you roll';
	return 'Not now';
}
