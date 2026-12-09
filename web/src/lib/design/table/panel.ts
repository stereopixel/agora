/**
 * A seat's panel (M16 `SeatPanel`) from its `Mat`: the score and goal, the cards in hand first, then
 * the game's own counts in short words, and where the points come from. A game leaves out (`hide`)
 * the stats its tracks or reference card already show with their meaning.
 */
import type { SeatStat } from './SeatPanel.svelte';
import type { Mat } from './mat.js';

export function panelStats(mat: Mat, hide: ReadonlySet<string> = new Set()): SeatStat[] {
	const hand = mat.piles.find((p) => p.tone === 'back');
	return [
		...(hand ? [{ value: hand.count, label: hand.count === 1 ? 'card' : 'cards' }] : []),
		...mat.stats
			.filter((s) => !hide.has(s.id))
			.map((s) => ({
				value: s.value,
				of: s.max,
				label: s.id,
				tip: s.explain ? `${s.label}. ${s.explain}` : s.label
			}))
	];
}

/** Where a seat's points come from, in a line, for its score's tip. */
export function scoreTip(mat: Mat): string | undefined {
	const parts = [
		mat.scoreNote,
		...(mat.points ?? []).filter((r) => r.points).map((r) => `${r.label}: ${r.points}`)
	].filter(Boolean);
	return parts.length ? parts.join(' · ') : undefined;
}

/** The `SeatPanel` props a `Mat` gives: spread them in (`<SeatPanel {...panelOf(mat)} … />`). */
export function panelOf(mat: Mat, hide?: ReadonlySet<string>) {
	return {
		seat: mat.seat,
		score: typeof mat.score === 'number' ? mat.score : 0,
		goal: mat.goal,
		stats: panelStats(mat, hide),
		scoreTip: scoreTip(mat)
	};
}
