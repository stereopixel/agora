/**
 * The survey at the end of a round, told: what is counted, the birds that count on your own reserve
 * one after the other, then everyone's place and points at once. Pure.
 */
import { CLIMB } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/hedgerow.js';
import { RULES } from './data.js';
import { earned, marksOf, type Mark } from './earned.js';
import { TWITCHER } from './mat.js';
import type { Teller } from './story.js';

/** The key (`Step.hold`) of everyone's points before a survey, held until it is told. */
export const SURVEYED = 'surveyed';

export interface SurveyScene {
	kind: 'survey';
	/** Whose reserve is shown: yours. */
	seat: number;
	round: number;
	/** By seat, then the Twitcher. */
	counts: number[];
	points: number[];
	lit: Mark[];
	counted: boolean;
	totals: number[];
}

const READ = 900;
const EACH = 160;
const RUN = 1100;
const PAUSE = 400;
const AFTER = 2300;

export function survey(
	e: Extract<Event, { type: 'surveyed' }>,
	now: PublicView,
	t: Teller
): Omit<Step, 'id'> {
	const { round, counts, points } = e;
	const by = earned(RULES.surveys[now.surveys[round].survey], now.players[t.me].rows);
	const marks = marksOf(by, true);
	const each = Math.min(EACH, RUN / Math.max(1, by.length));
	const litAt = (i: number) => Math.round(READ + i * each);
	const hit = litAt(by.length) + PAUSE;
	const ms = hit + AFTER;
	const after = now.players.map((p) => p.points);
	if (now.twitcher) after[TWITCHER] = now.twitcher.points;
	const before = after.map((n, s) => n - points[s]);
	const board = (at: number, till: number, lit: number, counted = false): Part => ({
		kind: 'board',
		at,
		ms: till - at + 60,
		data: {
			kind: 'survey',
			seat: t.me,
			round,
			counts,
			points,
			lit: marks.slice(0, lit),
			counted,
			totals: counted ? after : before
		} satisfies SurveyScene
	});
	return {
		seat: null,
		title: `Round ${round + 1}: the survey`,
		sub: `${points[t.me] ? `${points[t.me]} for you` : 'Nothing for you'}, ${Math.max(...points)} for the most`,
		focus: [],
		hold: { [SURVEYED]: before },
		parts: [
			board(0, by.length ? READ : hit, 0),
			...by.map((_, i) => board(litAt(i), i + 1 < by.length ? litAt(i + 1) : hit, i + 1)),
			board(hit, ms, by.length, true),
			{ kind: 'reveal', at: hit, keys: [SURVEYED] },
			...by.map((_, i): Part => ({
				kind: 'cue',
				at: litAt(i),
				cues: [{ id: 'hedgerow.count', rate: 2 ** (CLIMB[Math.min(i, CLIMB.length - 1)] / 12) }]
			})),
			{ kind: 'cue', at: hit, cues: [{ id: points[t.me] ? 'hedgerow.score' : 'hedgerow.miss' }] },
			...points.flatMap((n, seat): Part[] => {
				const mat = `[data-mat-seat="${seat}"]`;
				if (!n) return [];
				const text = `+${n}`;
				return [
					{ kind: 'tag', at: hit, seat, anchor: [`${mat} .score`, mat], text, why: 'survey' }
				];
			})
		],
		ms
	};
}
