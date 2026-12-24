/**
 * The end of the game, counted (docs/motion.md): kind by kind, every city at once. A step first says
 * what is counted, then shows what earned it in every city, and only then do all the points land.
 * The last one sorts the cities and names the winner (`Count.svelte`). Pure.
 */
import { CLIMB } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { Column, Final, PublicView } from '#lib/engine/colossi.js';
import type { Teller } from './story.js';
import { COLUMNS } from './trend.js';

export type Line = Final['lines'][number];

interface Counting {
	kind: 'count';
	/** The points of this step are in the totals. */
	counted: boolean;
	totals: number[];
	/** The seats from the top down. */
	order: number[];
}
export type CountScene = Counting &
	(
		| {
				/** The kind being counted (an index into `COLUMNS`). */
				column: number;
				/** What earned the points and what they come to, by seat. */
				lines: Line[][];
				points: number[];
		  }
		| {
				column: null;
				winners: number[];
				/** Every kind's points, by seat. */
				cells: number[][];
		  }
	);

/** The heading alone, before anything shows under it. */
export const READ = 450;
/** Between two of the things that earned a score. */
export const EACH = 170;
/** Reading the points and the totals: so long, and this much more for each city that got some. */
const AFTER = 900;
const AFTER_EACH = 190;
const SORT_AT = 900;
const SORT_MS = 3800;
/** So the next picture takes over with nothing in between. */
const OVERLAP = 60;

const HOW: Record<Column, string> = {
	conflicts: '1, 3 and 5 for a win in each age, −1 for a loss',
	treasury: '1 for every 3 coins',
	monument: 'What the raised stages show',
	civic: 'What each building shows',
	learning: 'Alike: their number times itself. One of each: 7',
	trade: 'For what each building counts',
	guilds: 'For what each guild counts'
};
const TITLE: Partial<Record<Column, string>> = {
	monument: 'Monuments',
	civic: 'Civic buildings',
	trade: 'Trade buildings'
};

export const linesIn = (f: Final, column: Column) => f.lines.filter((l) => l.column === column);
const sum = (lines: readonly Line[]) => lines.reduce((n, l) => n + l.points, 0);

export const columnTitle = (column: number) => TITLE[COLUMNS[column][0]] ?? COLUMNS[column][1];

export function closing(now: PublicView, t: Teller): Step[] {
	const { finals } = now;
	const order = finals.map((_, i) => (t.me + i) % finals.length);
	const cells = finals.map((f) => COLUMNS.map(([key]) => sum(linesIn(f, key))));
	let totals = finals.map(() => 0);
	const steps: Step[] = [];
	COLUMNS.forEach(([key], column) => {
		const lines = finals.map((f) => linesIn(f, key));
		const most = Math.max(...lines.map((l) => l.length));
		if (!most) return;
		const points = lines.map(sum);
		const before = totals;
		totals = totals.map((n, s) => n + points[s]);
		const hit = READ + most * EACH + 350;
		const ms = hit + AFTER + lines.filter((l) => l.length).length * AFTER_EACH;
		const scene = { kind: 'count', column, lines, points, order } as const;
		const cue = {
			id: 'colossi.point',
			rate: 2 ** (CLIMB[Math.min(steps.length, CLIMB.length - 1)] / 12)
		};
		steps.push({
			id: `end-${key}`,
			seat: null,
			title: columnTitle(column),
			sub: HOW[key],
			focus: [],
			parts: [
				board(0, hit, { ...scene, counted: false, totals: before }),
				board(hit, ms - hit, { ...scene, counted: true, totals }),
				{ kind: 'cue', at: hit, cues: [cue] }
			],
			ms
		});
	});
	return now.outcome ? [...steps, won(now, t, order, cells, totals)] : steps;
}

const board = (at: number, ms: number, data: CountScene): Part => ({
	kind: 'board',
	at,
	ms: ms + OVERLAP,
	data
});

function won(
	now: PublicView,
	t: Teller,
	order: number[],
	cells: number[][],
	totals: number[]
): Step {
	const placed = now.outcome!.toSorted((a, b) => a.rank - b.rank);
	const winners = placed.filter((p) => p.rank === 1).map((p) => p.seat);
	const next = placed.find((p) => p.rank > 1);
	const top = totals[winners[0]];
	const scene = { kind: 'count', column: null, winners, cells, totals, counted: true } as const;
	return {
		id: 'end-won',
		seat: null,
		title: `${winText(winners, t)} with ${top}`,
		sub: !next
			? ''
			: next.score === top
				? `${t.who(next.seat)} ${next.seat === t.me ? 'have' : 'has'} ${top} too, but fewer coins`
				: `${t.who(next.seat)} ${next.seat === t.me ? 'come' : 'comes'} second with ${next.score}`,
		focus: [],
		parts: [
			board(0, SORT_AT, { ...scene, order }),
			board(SORT_AT, SORT_MS - SORT_AT, { ...scene, order: placed.map((p) => p.seat) }),
			{ kind: 'cue', at: SORT_AT, cues: [{ id: 'colossi.reveal' }] }
		],
		ms: SORT_MS
	};
}

/** "Dora wins", "You win", "Ada and Cleo win". */
export const winText = (winners: readonly number[], t: Teller) =>
	`${winners.map(t.who).join(' and ')} ${winners.length > 1 || winners[0] === t.me ? 'win' : 'wins'}`;
