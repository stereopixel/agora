/**
 * The end of the game told one score at a time (docs/motion.md): for each player, the lowest total
 * first, the birds, what lies on them, the surveys and every field study. Each step says what is
 * counted (`ScoreTold`), lights the birds that earned it one by one while the number climbs, and only
 * then adds the points. Pure.
 */
import { CLIMB, voiceOf } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { Perch, PublicView } from '#lib/engine/hedgerow.js';
import { bird, RULES, study, total } from './data.js';
import { earned, earners, type Earner } from './earned.js';
import { TWITCHER } from './mat.js';
import type { Teller } from './story.js';

/** One thing that scores. */
interface Score {
	/** The study counted, whose card is shown. */
	study?: number;
	name: string;
	how: string;
	points: number;
	/** The birds that earned it. */
	by?: Earner[];
}

export interface ScoreScene {
	kind: 'score';
	seat: number;
	study: number | null;
	name: string;
	how: string;
	/** The birds lit so far (`spotKey`), and what they come to. */
	lit: string[];
	count: number | null;
	points: number;
	/** The points have been added: `totals` has them. */
	counted: boolean;
	/** Every seat's points so far, then the Twitcher's. */
	totals: number[];
	/** What this player has been given so far. */
	list: { label: string; points: number }[];
}

/** Read what it is first, then see each bird that counts, then see it land. */
const READ = 650;
const EACH = 210;
const PAUSE = 300;
const AFTER = 1000;
/** A moment more than each part lasts, so the next takes over with nothing in between. */
const OVERLAP = 60;

export function closing(now: PublicView, t: Teller): Step[] {
	const order = now.finals.map((f, seat) => ({ seat, total: f.total }));
	if (now.twitcher) order.push({ seat: TWITCHER, total: now.twitcher.points });
	const totals = order.map(() => 0);
	order.sort((a, b) => a.total - b.total);
	return order.flatMap(({ seat }) => {
		const alone = !!now.twitcher && seat === TWITCHER;
		const who = alone ? 'The Twitcher' : t.who(seat);
		let list: ScoreScene['list'] = [];
		return (alone ? twitcherScores(now) : scores(now, seat)).map((s, i) => {
			const before = { totals: [...totals], list };
			totals[seat] += s.points;
			list = [...list, { label: s.name, points: s.points }];
			return told(s, {
				id: `score-${seat}-${i}`,
				seat,
				who,
				table: alone,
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
	who: string;
	/** The Twitcher has no seat: the step is the table's. */
	table: boolean;
	before: Pick<ScoreScene, 'totals' | 'list'>;
	after: Pick<ScoreScene, 'totals' | 'list'>;
	voice: ReturnType<typeof voiceOf>;
}

function told(s: Score, o: Telling): Step {
	const by = s.by ?? [];
	const hit = READ + by.length * EACH + PAUSE;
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
			lit: by.slice(0, lit).map((e) => e.key),
			count: s.by ? by.slice(0, lit).reduce((n, e) => n + e.adds, 0) : null,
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
	const litAt = (i: number) => READ + i * EACH;
	return {
		id: o.id,
		seat: o.table ? null : o.seat,
		title: `${o.who}: ${s.study === undefined ? s.name.toLowerCase() : s.name}`,
		sub: s.how,
		focus: ['.hg-stage'],
		parts: [
			board(0, by.length ? READ : hit, 0),
			...by.map((_, i) => board(litAt(i), i + 1 < by.length ? litAt(i + 1) : hit, i + 1)),
			board(hit, hit + AFTER, by.length, true),
			...by.map((_, i) =>
				cue(litAt(i), 'hedgerow.count', 2 ** (CLIMB[Math.min(i, CLIMB.length - 1)] / 12))
			),
			cue(hit, s.points ? 'hedgerow.score' : 'hedgerow.miss')
		],
		ms: hit + AFTER
	};
}

const surveys = (now: PublicView, seat: number): Score => ({
	name: 'Surveys',
	how: now.surveys.map((s, i) => `Round ${i + 1}: ${s.points?.[seat] ?? 0}`).join(', '),
	points: now.surveys.reduce((n, s) => n + (s.points?.[seat] ?? 0), 0)
});

function scores(now: PublicView, seat: number): Score[] {
	const f = now.finals[seat];
	const { rows } = now.players[seat];
	const each = (name: string, points: number, worth: (p: Perch) => number): Score[] =>
		points ? [{ name, how: 'A point each', points, by: earners(rows, worth) }] : [];
	return [
		{
			name: 'Birds',
			how: 'The points on each',
			points: f.birds,
			by: earners(rows, (p) => bird(p.bird).points)
		},
		...each('Eggs', f.eggs, (p) => p.eggs),
		...each('Stored food', f.stored, (p) => total(p.stored)),
		...each('Tucked cards', f.tucked, (p) => p.tucked),
		surveys(now, seat),
		...f.studies.map((s) => ({
			study: s.study,
			name: study(s.study).name,
			how: `Counted ${s.count}`,
			points: s.points,
			by: earned(RULES.studies[s.study].ask, rows)
		}))
	];
}

/** What each of the Twitcher's unseen cards is worth (H11.8). */
const UNSEEN = { casual: 3, keen: 4, obsessed: 5 } as const;

/** The Twitcher's points, kind by kind. */
export function twitcherScores(now: PublicView): Score[] {
	const t = now.twitcher!;
	const each = UNSEEN[now.cfg.twitcher];
	return [
		{
			name: 'Birds spotted',
			how: 'The points on each',
			points: t.spotted.reduce((n, b) => n + bird(b).points, 0)
		},
		{ name: 'Birds unseen', how: `${t.unseen} at ${each} points each`, points: t.unseen * each },
		{ name: 'Eggs', how: 'A point each', points: t.eggs },
		surveys(now, TWITCHER)
	];
}
