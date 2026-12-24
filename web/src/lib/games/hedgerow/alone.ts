/** A game played alone, for the results: the Twitcher has no seat, so what they did is added here. Pure. */
import type { PublicView } from '#lib/engine/hedgerow.js';
import type { BreakdownRow, Standing } from '#lib/screens/Results.svelte';
import { twitcherScores } from './closing.js';
import { TWITCHER } from './mat.js';

/** Food the Twitcher has left, for a tie (H11.9). */
const FOOD = 2;

/** Both of you, the winner first, and who won in so many words. Level on points and on food left, you
 * share the win. */
export function duel(
	pub: PublicView,
	you: Standing,
	portrait: string
): { headline: string; standings: Standing[] } {
	const theirs = pub.twitcher!.points;
	const won = you.rank === 1;
	const level = won && you.score === theirs && pub.finals[0]?.food === FOOD;
	const them: Standing = {
		seat: TWITCHER,
		name: 'The Twitcher',
		score: theirs,
		rank: won && !level ? 2 : 1,
		you: false,
		portrait
	};
	return {
		headline: level
			? 'You and the Twitcher share the win'
			: won
				? 'You beat the Twitcher!'
				: 'The Twitcher wins',
		standings: won ? [you, them] : [them, you]
	};
}

/** Where the Twitcher's points came from, beside yours, with a row for what only they have. */
export function withTwitcher(rows: BreakdownRow[], pub: PublicView): BreakdownRow[] {
	const theirs = new Map(twitcherScores(pub).map((s) => [s.name, s.points]));
	const of = (label: string) => theirs.get(label) ?? 0;
	const both = rows.map((r) => ({
		...r,
		points: [...r.points, of(r.label === 'Birds' ? 'Birds spotted' : r.label)]
	}));
	both.splice(1, 0, { label: 'Birds unseen', points: [0, of('Birds unseen')] });
	return both;
}
