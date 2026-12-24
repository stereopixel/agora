/** What a player's points are made of, kind by kind, and the birds that earned each. Pure. */
import type { Perch, PublicView } from '#lib/engine/hedgerow.js';
import { bird, RULES, study, total } from './data.js';
import { earned, earners, type Earner } from './earned.js';
import type { Line } from './closing.js';
import { TWITCHER } from './mat.js';

/** One thing that scores. */
export interface Score {
	/** The study counted, whose card is shown. */
	study?: number;
	name: string;
	/** What for, in a word (the score's tag). */
	why: string;
	how: string;
	/** How the points come about, once they are counted (at most 34 characters). */
	sum: string;
	points: number;
	/** The birds that earned it. */
	by?: Earner[];
	/** Several kinds counted together: each of them, for the list. */
	lines?: Line[];
	/** The points of each round's survey. */
	surveys?: number[];
}

const pts = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;

/** "7 + 5 + 3 = 15 points", or how many there were where that is too long to read. */
export function sumOf(adds: number[], things: string): string {
	const n = adds.reduce((a, b) => a + b, 0);
	if (adds.length < 2) return pts(n);
	const long = `${adds.join(' + ')} = ${pts(n)}`;
	return long.length <= 34 ? long : `${adds.length} ${things}: ${pts(n)}`;
}

const surveys = (now: PublicView, seat: number): Score => {
	const each = now.surveys.map((s) => s.points?.[seat] ?? 0);
	return {
		name: 'Surveys',
		why: 'surveys',
		how: 'One each round',
		sum: sumOf(each, 'surveys'),
		points: each.reduce((a, b) => a + b, 0),
		surveys: each
	};
};

/** Eggs, stored food and tucked cards are a point each and lie on the birds: counted in one go. */
function onBirds(now: PublicView, seat: number): Score {
	const f = now.finals[seat];
	const lines = [
		{ label: 'Eggs', points: f.eggs },
		{ label: 'Food', points: f.stored },
		{ label: 'Cards', points: f.tucked }
	]
		.filter((l) => l.points)
		.map((l) => ({ ...l, under: 'On birds' }));
	const names = lines.map((l, i) => (i ? l.label.toLowerCase() : l.label));
	return {
		name: names.length ? names.join(', ').replace(/, (\w+)$/, ' and $1') : 'Eggs',
		why: names.length === 1 ? names[0].toLowerCase() : 'on birds',
		how: '1 point each',
		sum: sumOf(
			lines.map((l) => l.points),
			'kinds'
		),
		points: f.eggs + f.stored + f.tucked,
		lines,
		by: earners(now.players[seat].rows, (p: Perch) => p.eggs + total(p.stored) + p.tucked)
	};
}

export function scores(now: PublicView, seat: number): Score[] {
	const f = now.finals[seat];
	const { rows } = now.players[seat];
	const birds = earners(rows, (p) => bird(p.bird).points);
	return [
		{
			name: 'Birds',
			why: 'birds',
			how: 'The points on each',
			sum: sumOf(
				birds.map((b) => b.adds),
				'birds'
			),
			points: f.birds,
			by: birds
		},
		onBirds(now, seat),
		surveys(now, seat),
		...f.studies.map((s) => ({
			study: s.study,
			name: study(s.study).name,
			why: 'study',
			how: 'A field study, secret until now',
			sum: `${s.count} counted: ${pts(s.points)}`,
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
	const spotted = t.spotted.map((b, i) => ({ key: `spotted:${i}`, adds: bird(b).points }));
	return [
		{
			name: 'Birds spotted',
			why: 'spotted',
			how: 'The points on each',
			sum: sumOf(
				spotted.map((s) => s.adds),
				'birds'
			),
			points: spotted.reduce((n, s) => n + s.adds, 0),
			by: spotted.filter((s) => s.adds)
		},
		{
			name: 'Birds unseen',
			why: 'unseen',
			how: `${t.unseen} at ${each} points each`,
			sum: `${t.unseen} × ${each} = ${pts(t.unseen * each)}`,
			points: t.unseen * each
		},
		{ name: 'Eggs', why: 'eggs', how: '1 point each', sum: pts(t.eggs), points: t.eggs },
		surveys(now, TWITCHER)
	];
}
