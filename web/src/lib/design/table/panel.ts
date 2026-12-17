/**
 * A seat's panel (M16 `SeatPanel`) from its `Mat`: the score and goal, the cards in hand first, then
 * the game's own counts in short words, and where the points come from. A game leaves out (`hide`)
 * the stats its tracks or reference card already show with their meaning.
 */
import type { SeatStat } from './SeatPanel.svelte';
import type { Mat } from './mat.js';

export function panelStats(
	mat: Mat,
	hide: ReadonlySet<string> = new Set(),
	pic?: (id: string) => string | undefined
): SeatStat[] {
	return [
		...mat.piles
			.filter((p) => !hide.has(p.id))
			.map((p) => {
				const isHand = p.tone === 'back';
				const heading = isHand
					? 'Cards in hand. Hand limit'
					: `${p.label[0].toUpperCase()}${p.label.slice(1)}. Limit`;
				return {
					value: p.count,
					of: p.limit,
					label: isHand ? (p.count === 1 ? 'card' : 'cards') : p.id,
					pic: pic?.(p.id),
					tip: !p.limit
						? isHand
							? undefined
							: `${p.count} ${p.label}.`
						: p.count > p.limit
							? `Over the ${isHand ? 'hand ' : ''}limit of ${p.limit}: ${p.overNote ?? 'too many cards in hand'}.`
							: `${heading} ${p.limit}.`,
					warn: !!p.limit && p.count > p.limit
				};
			}),
		...mat.stats
			.filter((s) => !hide.has(s.id))
			.map((s) => ({
				value: s.value,
				of: s.max,
				label: s.id,
				pic: pic?.(s.id),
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
/** `pic` gives a stat the game's own picture (by the stat's id), drawn before its number. */
export function panelOf(
	mat: Mat,
	hide?: ReadonlySet<string>,
	pic?: (id: string) => string | undefined
) {
	return {
		seat: mat.seat,
		score: mat.score,
		scoreLabel: mat.scoreLabel,
		goal: mat.goal,
		stats: panelStats(mat, hide, pic),
		scoreTip: scoreTip(mat),
		hidden: mat.hidden
	};
}
