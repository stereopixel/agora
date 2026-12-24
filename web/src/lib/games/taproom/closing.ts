/**
 * The end of the game counted (docs/motion.md), as the last steps of the story: a kind of card at a
 * time, everyone at once (Nobles, guests, Tavern cards). Each step lays out the cards of that kind
 * (`Count.svelte`) and only then adds their points; the last names the winner and sorts the rows.
 * Pure.
 */
import { CLIMB, voiceOf } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import { KINDS, type PublicView, type Worth } from '#lib/engine/taproom.js';
import { RULES, guestOf } from './data.js';
import type { Teller } from './story.js';

export type CountKind = keyof Worth;

export interface CountRow {
	seat: number;
	/** Their cards of this kind, the best first. */
	cards: number[];
	points: number;
	/** Their total before and after this kind. */
	before: number;
	after: number;
	/** What each kind brought, once all are counted. */
	list: { title: string; points: number }[];
}

export interface CountScene {
	kind: 'count';
	/** What is counted; null: all of it is, and the rows stand in their final order. */
	what: CountKind | null;
	title: string;
	how: string;
	rows: CountRow[];
	counted: boolean;
	/** The seats that won, once that is told. */
	won: number[];
}

/** Cards laid out from `FIRST` on, all within `DEAL`; read; the points land; read again. */
export const FIRST = 200;
export const DEAL = 1000;
const HIT = 1600;
const AFTER = 1250;
const WINNER = 2700;
/** A moment more than each part lasts, so the next one takes over with nothing in between. */
const OVERLAP = 60;

const EACH = 'The points on each card';
const COUNTED: { id: CountKind; title: string; how: string; cue: string }[] = [
	{ id: 'nobles', title: 'Nobles', how: `${RULES.noble.vp} points each`, cue: 'taproom.noble' },
	{ id: 'guests', title: 'Guests', how: EACH, cue: 'taproom.guest' },
	{ id: 'staff', title: 'Tavern cards', how: EACH, cue: 'taproom.card' }
];

/** Points on any card (T11). */
export function pointsOn(face: number): number {
	if (face < KINDS.length) return RULES.tavern[face].vp;
	if (face === RULES.noble.face) return RULES.noble.vp;
	return guestOf(face)?.vp ?? 0;
}

/** The kind a card is counted with; null: a Regular, worth nothing. */
function kindOf(face: number): CountKind | null {
	if (face < KINDS.length) return 'staff';
	if (face === RULES.noble.face) return 'nobles';
	return guestOf(face) ? 'guests' : null;
}

/** A seat's cards of one kind, the best first. */
export const cardsOf = (pub: PublicView, seat: number, kind: CountKind) =>
	(pub.tally?.cards[seat] ?? [])
		.filter((f) => kindOf(f) === kind)
		.sort((a, b) => pointsOn(b) - pointsOn(a) || a - b);

/** The cards as laid out: one each, or (`stack`) equal ones as one picture with how many. */
export function piles(cards: number[], stack: boolean): { face: number; n: number }[] {
	if (!stack) return cards.map((face) => ({ face, n: 1 }));
	return [...new Set(cards)].map((face) => ({ face, n: cards.filter((f) => f === face).length }));
}

export function closing(now: PublicView, t: Teller): Step[] {
	const totals = now.players.map(() => 0);
	const lists = now.players.map((): CountRow['list'] => []);
	const out: Step[] = [];
	const board = (at: number, ms: number, data: Omit<CountScene, 'kind'>): Part => ({
		kind: 'board',
		at,
		ms: ms + OVERLAP,
		data: { kind: 'count', ...data } satisfies CountScene
	});
	const step = (id: string, title: string, how: string, parts: Part[], ms: number) =>
		out.push({
			id: `end-${id}`,
			seat: null,
			title,
			sub: `${how}.`,
			focus: ['[data-board]'],
			parts,
			ms
		});

	for (const k of COUNTED) {
		const rows = now.players.map(({ worth }, seat): CountRow => {
			const points = worth[k.id];
			const before = totals[seat];
			totals[seat] += points;
			lists[seat].push({ title: k.title, points });
			const cards = cardsOf(now, seat, k.id);
			return { seat, cards, points, before, after: totals[seat], list: [] };
		});
		if (rows.every((r) => !r.cards.length)) continue;
		const scene = { what: k.id, title: k.title, how: k.how, rows, won: [] };
		step(
			k.id,
			k.title,
			k.how,
			[
				board(0, HIT, { ...scene, counted: false }),
				{ kind: 'cue', at: FIRST, cues: [{ id: k.cue }] },
				board(HIT, AFTER, { ...scene, counted: true }),
				{
					kind: 'cue',
					at: HIT,
					cues: [{ id: 'taproom.coin', rate: 2 ** (CLIMB[out.length] / 12) }]
				}
			],
			HIT + AFTER
		);
	}

	const order = [...(now.outcome ?? [])].sort((a, b) => a.rank - b.rank);
	const won = order.filter((o) => o.rank === 1).map((o) => o.seat);
	if (!won.length) return out;
	const best = totals[won[0]];
	const names = won.map(t.who).join(' and ');
	const title =
		won.length > 1
			? `${names} share the win`
			: `${names} ${won[0] === t.me ? 'win' : 'wins'} with ${best}`;
	const how =
		totals.filter((x) => x === best).length > won.length
			? 'The tie goes to the most Thalers and Beer'
			: 'The most points';
	const rows = order.map(({ seat }) => ({
		seat,
		cards: [],
		points: 0,
		before: totals[seat],
		after: totals[seat],
		list: lists[seat]
	}));
	step(
		'winner',
		title,
		how,
		[
			board(0, WINNER, { what: null, title, how, rows, counted: true, won }),
			{
				kind: 'cue',
				at: 0,
				cues: [{ id: 'taproom.bell', ...voiceOf(won[0], t.me, now.players.length) }]
			}
		],
		WINNER
	);
	return out;
}
