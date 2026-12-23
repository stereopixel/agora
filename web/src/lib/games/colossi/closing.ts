/**
 * The end of the game told one score at a time (docs/motion.md): column by column, and in each the
 * lowest total first and the winner last. Each step shows whose points, what for and everything that
 * earned them (`Count.svelte`), and only then adds them to the sheet. Pure.
 */
import { CLIMB, voiceOf } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { Column, Final, PublicView } from '#lib/engine/colossi.js';
import type { Teller } from './story.js';
import { COLUMNS } from './trend.js';

export type Line = Final['lines'][number];

export interface CountScene {
	kind: 'count';
	seat: number;
	column: number;
	/** What earned the points. */
	lines: Line[];
	points: number;
	/** The points are on the sheet. */
	counted: boolean;
	/** The sheet so far, by seat then column; null until counted. */
	cells: (number | null)[][];
	totals: number[];
}

const READ = 450;
/** Between two of the things that earned a score. */
export const EACH = 150;
const AFTER = 750;
/** So the next picture takes over with nothing in between. */
const OVERLAP = 60;

export const linesIn = (f: Final, column: Column) => f.lines.filter((l) => l.column === column);
const sum = (lines: readonly Line[]) => lines.reduce((n, l) => n + l.points, 0);

export function closing(now: PublicView, t: Teller): Step[] {
	const seats = now.finals.map((_, s) => s);
	const order = [...seats].sort((a, b) => now.finals[a].total - now.finals[b].total);
	const cells: (number | null)[][] = seats.map(() => COLUMNS.map(() => null));
	const totals = seats.map(() => 0);
	const out: Step[] = [];
	COLUMNS.forEach(([key, label], column) => {
		// who has nothing here is written down with the first one counted
		const counted = order.filter((s) => linesIn(now.finals[s], key).length);
		for (const s of order) if (!counted.includes(s)) cells[s][column] = 0;
		counted.forEach((seat, nth) => {
			const lines = linesIn(now.finals[seat], key);
			const points = sum(lines);
			const before = { cells: cells.map((r) => [...r]), totals: [...totals] };
			cells[seat][column] = points;
			totals[seat] += points;
			const after = { cells: cells.map((r) => [...r]), totals: [...totals] };
			const hit = READ + Math.min(lines.length, 8) * EACH;
			const voice = voiceOf(seat, t.me, now.seats);
			const scene = { kind: 'count', seat, column, lines, points } as const;
			const show = (at: number, ms: number, done: boolean): Part => ({
				kind: 'board',
				at,
				ms: ms + OVERLAP,
				data: { ...scene, counted: done, ...(done ? after : before) } satisfies CountScene
			});
			out.push({
				id: `end-${column}-${seat}`,
				seat: null,
				title: `${seat === t.me ? 'Your' : `${t.who(seat)}’s`} ${label.toLowerCase()}`,
				sub: `${points} ${Math.abs(points) === 1 ? 'point' : 'points'}`,
				focus: [],
				parts: [
					show(0, hit, false),
					show(hit, AFTER, true),
					{
						kind: 'cue',
						at: hit,
						cues: [
							{
								id: points < 0 ? 'colossi.defeat' : 'colossi.point',
								...voice,
								rate: 2 ** (CLIMB[Math.min(nth, CLIMB.length - 1)] / 12)
							}
						]
					}
				],
				ms: hit + AFTER
			});
		});
	});
	return out;
}
