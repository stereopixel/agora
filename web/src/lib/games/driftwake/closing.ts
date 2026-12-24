/**
 * The end of the game counted (docs/motion.md): somebody has the Prestige to win, so before the
 * results the table shows where everyone's came from, kind by kind and everyone at once, from the
 * engine's own tally. Each kind is named first; then its points land together on the sheet
 * (`Count.svelte`), on the cards and on their tags. Under 8 seconds. Pure.
 */
import { CLIMB } from '#lib/audio/cue.js';
import type { Part } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/driftwake.js';
import { statAt } from './anchors.js';
import { RULES } from './data.js';
import { plural, type Untold } from './payout.js';
import type { Teller } from './story.js';

type Tally = NonNullable<PublicView['tally']>['from'][number];
export const KINDS = [
	{
		id: 'contracts',
		label: 'Contracts',
		title: 'Prestige from contracts',
		sub: 'Each player’s share of what succeeded.',
		of: (f: Tally) => f.contracts
	},
	{
		id: 'objectives',
		label: 'Objectives',
		title: 'Prestige from objectives',
		sub: '1 Prestige for each objective claimed.',
		of: (f: Tally) => f.objectives
	},
	{
		id: 'hazard',
		label: 'Hazard',
		title: 'Prestige lost to hazard',
		sub: '1 Prestige lost for each hazard not blocked.',
		of: (f: Tally) => -f.hazard
	}
] as const;

export interface CountScene {
	kind: 'count';
	/** Which of `KINDS` is being counted; null: before the first, or all are. */
	counting: number | null;
	/** By seat, then kind; null until counted. */
	cells: (number | null)[][];
	totals: number[];
	/** Who won, once everything is counted. */
	winners: number[];
}

const OPEN = 1300;
const READ = 650;
const AFTER = 1150;
const WON = 1400;
const OVERLAP = 60;

export const signed = (n: number) => (n < 0 ? `−${-n}` : n ? `+${n}` : '0');

/** Whether this end is one to count: a race won on Prestige, not a forfeit or a solo score. */
export function counts(now: PublicView): boolean {
	return (
		!!now.outcome &&
		(now.revoked ?? null) === null &&
		now.mode !== 'solo' &&
		now.tally?.from.length === now.players.length &&
		// the sheet must come to what the cards say
		now.tally.from.every(
			(f, s) => KINDS.reduce((n, k) => n + k.of(f), 0) === now.players[s].prestige
		)
	);
}

export function closing(now: PublicView, t: Teller): Untold[] {
	if (!counts(now)) return [];
	const from = now.tally!.from;
	const cells: CountScene['cells'] = from.map(() => KINDS.map(() => null));
	const totals = from.map(() => 0);
	const show = (at: number, ms: number, o: Partial<CountScene> = {}): Part => ({
		kind: 'board',
		at,
		ms: ms + OVERLAP,
		data: {
			kind: 'count',
			counting: null,
			winners: [],
			...o,
			cells: cells.map((r) => [...r]),
			totals: [...totals]
		} satisfies CountScene
	});
	const step = (title: string, sub: string, ms: number, parts: Part[]): Untold => ({
		seat: null,
		title,
		sub,
		focus: [],
		parts,
		ms
	});

	const best = [...now.outcome!].sort((a, b) => a.rank - b.rank);
	const top = best[0].seat;
	const is = (s: number, you: string, they: string) => `${t.who(s)} ${s === t.me ? you : they}`;
	const reached = now.players[top].prestige >= RULES.winPrestige;
	const out = [
		step(
			reached ? `${is(top, 'have', 'has')} ${RULES.winPrestige} Prestige` : 'The game is over',
			'Where everyone’s Prestige came from.',
			OPEN,
			[show(0, OPEN), { kind: 'cue', at: 0, cues: [{ id: 'driftwake.switch' }] }]
		)
	];
	KINDS.forEach((k, i) => {
		const points = from.map(k.of);
		if (points.every((n) => !n)) return void points.forEach((_, s) => (cells[s][i] = 0));
		const before = show(0, READ, { counting: i });
		points.forEach((n, s) => {
			cells[s][i] = n;
			totals[s] += n;
		});
		const loses = points.some((n) => n < 0);
		out.push(
			step(k.title, k.sub, READ + AFTER, [
				before,
				show(READ, AFTER, { counting: i }),
				// everyone's, a 0 too: nobody's tag is left saying what was counted before; on a phone the
				// sheet and the card say it
				...(t.small ? [] : points).map((n, s): Part => ({
					kind: 'tag',
					at: READ,
					seat: s,
					anchor: statAt(s, 'score'),
					text: signed(n),
					why: k.id
				})),
				{
					kind: 'cue',
					at: READ,
					cues: [
						{ id: loses ? 'driftwake.hazard' : 'driftwake.prestige', rate: 2 ** (CLIMB[i] / 12) }
					]
				}
			])
		);
	});
	const winners = best.filter((o) => o.rank === 1).map((o) => o.seat);
	const score = now.players[top].prestige;
	const next = best.find((o) => o.rank > 1);
	const level = next !== undefined && now.players[next.seat].prestige === score;
	out.push(
		step(
			winners.length > 1
				? `${plural(winners.length, 'player')} share the win`
				: `${is(top, 'win', 'wins')} with ${score} Prestige`,
			level
				? `Level on Prestige, so net worth decides: ${now.players[top].netWorth} to ${now.players[next.seat].netWorth}.`
				: winners.length > 1
					? 'Level on Prestige and on net worth.'
					: 'The most Prestige wins.',
			WON,
			[show(0, WON, { winners })]
		)
	);
	return out;
}

/** The table while its end is counted: the cards count up with the sheet. */
export const countedView = (pub: PublicView, scene: CountScene | null): PublicView =>
	scene
		? {
				...pub,
				players: pub.players.map((p, s) => ({ ...p, prestige: scene.totals[s] }))
			}
		: pub;
