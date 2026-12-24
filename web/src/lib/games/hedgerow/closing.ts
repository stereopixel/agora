/**
 * The end of the game told one score at a time (docs/motion.md): player by player, the lowest total
 * first and the winner last. For each: the birds, what lies on them, the surveys and the field
 * studies. Each step says what is counted (`ScoreTold`), then the birds that earned it light one
 * after the other with what each adds (`Counted`), and only then the points land. Kinds worth
 * nothing are skipped. Pure.
 */
import { CLIMB, voiceOf } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/hedgerow.js';
import { marksOf, type Mark } from './earned.js';
import { TWITCHER } from './mat.js';
import { scores, twitcherScores, type Score } from './scores.js';
import type { Teller } from './story.js';

export interface ScoreScene {
	kind: 'score';
	seat: number;
	study: number | null;
	name: string;
	how: string;
	/** What each round's survey gave, while those are counted. */
	surveys: number[] | null;
	/** Birds earn this one: those not counted step back. */
	onBirds: boolean;
	/** The birds counted so far, with what each shows. */
	lit: Mark[];
	/** They are counted (a study), not worth their points. */
	tally: boolean;
	/** What they come to so far. */
	count: number;
	points: number;
	/** The points have been added: `totals` has them. */
	counted: boolean;
	/** Every seat's points so far, then the Twitcher's. */
	totals: number[];
	/** What this player has been given so far. */
	list: Line[];
}

export interface Line {
	label: string;
	points: number;
	/** What a phone, with room for one line, adds it to. */
	under?: string;
}

/** Read what it is, see each bird that counts (all of them within `RUN`), see it land. */
const READ = 480;
const EACH = 120;
const RUN = 660;
const PAUSE = 160;
const AFTER = 720;
/** A player's last score stands a little longer, with their total. */
const LAST = 450;
/** A moment more than each part lasts, so the next takes over with nothing in between. */
const OVERLAP = 60;

const lineOf = (s: Score): Line => ({
	label: s.name,
	points: s.points,
	under: s.study === undefined ? undefined : 'Studies'
});

/** The list in one short line. */
export function folded(list: readonly Line[]): Line[] {
	const sums = new Map<string, number>();
	for (const { label, points, under = label } of list)
		sums.set(under, (sums.get(under) ?? 0) + points);
	return [...sums].flatMap(([label, points]) => (points ? [{ label, points }] : []));
}

export function closing(now: PublicView, t: Teller): Step[] {
	const rank = (seat: number) => now.outcome?.find((o) => o.seat === seat)?.rank ?? 0;
	const order = now.finals.map((f, seat) => ({ seat, total: f.total, rank: rank(seat) }));
	// alone, only your place is given: the Twitcher's is the other one
	if (now.twitcher)
		order.push({ seat: TWITCHER, total: now.twitcher.points, rank: 3 - (rank(0) || 1) });
	const totals = order.map(() => 0);
	order.sort((a, b) => a.total - b.total || b.rank - a.rank);
	return order.flatMap(({ seat }) => {
		const theirs = !!now.twitcher && seat === TWITCHER;
		const whose = theirs ? 'The Twitcher’s' : seat === t.me ? 'Your' : `${t.who(seat)}’s`;
		const all = theirs ? twitcherScores(now) : scores(now, seat);
		// what came to nothing takes no time, but is on the list
		const nothing = all.filter((s) => !s.points).map((s) => lineOf(s));
		let list: Line[] = [];
		return all
			.filter((s) => s.points)
			.map((s, i, kept) => {
				const before = { totals: [...totals], list };
				totals[seat] += s.points;
				const last = i === kept.length - 1;
				list = [...list, ...(s.lines ?? [lineOf(s)]), ...(last ? nothing : [])];
				return told(s, {
					id: `score-${seat}-${i}`,
					seat,
					title: `${whose} ${s.study === undefined ? s.name.toLowerCase() : `study: ${s.name}`}`,
					theirs,
					last,
					before,
					after: { totals: [...totals], list },
					voice: voiceOf(seat, t.me, order.length)
				});
			});
	});
}

interface Telling {
	id: string;
	seat: number;
	title: string;
	/** The Twitcher has no seat: the step is the table's. */
	theirs: boolean;
	last: boolean;
	before: Pick<ScoreScene, 'totals' | 'list'>;
	after: Pick<ScoreScene, 'totals' | 'list'>;
	voice: ReturnType<typeof voiceOf>;
}

function told(s: Score, o: Telling): Step {
	const by = s.by ?? [];
	const tally = s.study !== undefined;
	const marks = marksOf(by, tally);
	const each = Math.min(EACH, RUN / Math.max(1, by.length));
	const litAt = (i: number) => Math.round(READ + i * each);
	const hit = litAt(by.length) + (by.length ? PAUSE : 0);
	const ms = hit + AFTER + (o.last ? LAST : 0);
	const board = (at: number, till: number, lit: number, counted = false): Part => ({
		kind: 'board',
		at,
		ms: till - at + OVERLAP,
		data: {
			kind: 'score',
			seat: o.seat,
			study: s.study ?? null,
			name: s.name,
			how: s.how,
			surveys: s.surveys ?? null,
			onBirds: by.length > 0,
			lit: marks.slice(0, lit),
			tally,
			count: by.slice(0, lit).reduce((n, e) => n + e.adds, 0),
			points: s.points,
			counted,
			...(counted ? o.after : o.before)
		} satisfies ScoreScene
	});
	const cue = (at: number, id: string, rate = 1): Part => ({
		kind: 'cue',
		at,
		cues: [{ id, ...o.voice, rate }]
	});
	const mat = `[data-mat-seat="${o.seat}"]`;
	return {
		id: o.id,
		seat: o.theirs ? null : o.seat,
		title: o.title,
		sub: s.sum,
		focus: ['.hg-stage', ...(o.theirs ? [mat] : [])],
		parts: [
			board(0, by.length ? READ : hit, 0),
			...by.map((_, i) => board(litAt(i), i + 1 < by.length ? litAt(i + 1) : hit, i + 1)),
			board(hit, ms, by.length, true),
			...by.map((_, i) =>
				cue(litAt(i), 'hedgerow.count', 2 ** (CLIMB[Math.min(i, CLIMB.length - 1)] / 12))
			),
			cue(hit, 'hedgerow.score'),
			{
				kind: 'tag',
				at: hit,
				seat: o.seat,
				anchor: [`${mat} .score`, mat],
				text: `+${s.points}`,
				why: s.why
			}
		],
		ms
	};
}
