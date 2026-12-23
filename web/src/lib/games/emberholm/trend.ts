/** How a finished game went, for the results: points and cards round by round, and the dice. */
import type { PublicView } from '#lib/engine/emberholm.js';
import type { Trend } from '#lib/screens/Results.svelte';

/** Ways two dice make 2 to 12, of 36. */
const WAYS = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];

export function gameTrend(
	pub: Pick<PublicView, 'tally' | 'finalPoints' | 'seats' | 'island'>
): Trend | null {
	const { tally, finalPoints, seats } = pub;
	if (!tally?.turns.length || !finalPoints) return null;
	// a round: everyone's turn once (with 5 or 6, each is followed by someone's second turn)
	const size = seats * (pub.island === 'large' ? 2 : 1);
	const ends = tally.turns.filter((_, i) => (i + 1) % size === 0 || i === tally.turns.length - 1);
	const all = [...Array(seats).keys()];
	const labels = ends.map((_, i) => String(i + 1));
	const rolled = tally.rolls.reduce((a, n) => a + n, 0);
	return {
		title: 'Points each round',
		short: 'Points',
		labels,
		// the last round with every hidden relic shown
		values: all.map((s) =>
			ends.map((t, i) => (i === ends.length - 1 ? finalPoints[s] : t.points[s]))
		),
		more: [
			{
				title: 'Cards the dice paid',
				short: 'Cards',
				values: all.map((s) => ends.map((t) => t.got[s]))
			}
		],
		counts: {
			title: 'What was rolled',
			short: 'Dice',
			labels: WAYS.map((_, i) => String(i + 2)),
			values: tally.rolls,
			expected: WAYS.map((w) => (w * rolled) / 36)
		}
	};
}
