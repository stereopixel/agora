/**
 * What just happened at a Mainline table, told one move at a time (docs/motion.md): cards fly to
 * whoever took them, carriages roll onto a route while its points count up, a tunnel's three cards
 * turn one by one, and at the end every score is counted along the map (`closing.ts`). Pure.
 */
import { CLIMB, countUp, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Part, Step, Story } from '#lib/design/motion/story.js';
import type { Card, Event, PublicView } from '#lib/engine/mainline.js';
import { closing, type ScoreScene } from './closing.js';
import { cardName, city, payText, RULES, routeName } from './data.js';
import { paint } from './paint.js';
import { MS } from './symbols.js';

export interface Teller {
	me: number;
	who: (seat: number) => string;
	root?: string;
}

/** What the board draws itself for a step. */
export type Scene =
	| { kind: 'roll'; route: number; seat: number }
	| { kind: 'station'; city: number; seat: number }
	| { kind: 'dig'; route: number; turned: Card[]; colour: Card; extra: number }
	| ScoreScene;

/** Between two carriages rolling on, two tunnel cards (ms). */
export const ROLL_MS = 150;
export const TURN_MS = 650;
const FLIGHT = 800;

const matAt = (s: number) => `[data-mat-seat="${s}"]`;
const handAt = (s: number, c?: Card) => [
	...(c !== undefined ? [`${matAt(s)} [data-hand="${cardName(c)}"]`] : []),
	`[data-hand-of="${s}"]`,
	matAt(s)
];
const scoreAt = (s: number) => [`${matAt(s)} .score small`, `${matAt(s)} .score`, matAt(s)];
const routeAt = (r: number) => `[data-route="${r}"]`;
const cityAt = (c: number) => `[data-city="${c}"]`;

/** The events `now` has that `was` had not seen (the view keeps the latest 40). */
export function eventsSince(was: PublicView | null, now: PublicView): Event[] {
	if (!was || now.eventCount <= was.eventCount) return [];
	return now.events.slice(-Math.min(now.events.length, now.eventCount - was.eventCount));
}

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.eventCount < was.eventCount) return null;
	const events = eventsSince(was, now);
	const steps = events.flatMap((e, i) => step(e, now, t, `${was.eventCount + i}`));
	const ends = !was.finals.length && now.finals.length > 0;
	if (ends) steps.push(...closing(now, t));
	if (!steps.length) return null;
	const own = !ends && events.every((e) => 'seat' in e && e.seat === t.me);
	return {
		steps,
		summary: steps.map((s) => `${s.title}.`).join(' '),
		aside: own,
		own
	};
}

function step(e: Event, now: PublicView, t: Teller, id: string): Step[] {
	const seats = now.players.length;
	const you = (s: number) => s === t.me;
	/** "You take", "Ada takes". */
	const does = (s: number, mine: string, theirs = `${mine}s`) =>
		`${t.who(s)} ${you(s) ? mine : theirs}`;
	const cue = (s: number | null, name: string, at = 0, rate = 1): Part => ({
		kind: 'cue',
		at,
		cues: [{ id: name, rate, ...(s === null ? {} : voiceOf(s, t.me, seats)) }]
	});
	const fly = (s: number, from: string[], c: Card | undefined, at = 40): Part => ({
		kind: 'fly',
		at,
		from,
		to: handAt(s, you(s) ? c : undefined),
		seat: s,
		ms: FLIGHT,
		card: true,
		wide: true,
		hang: 160,
		...(c === undefined ? { icon: MS.of.card.glyph.d } : { img: paint.card(c, t.root) })
	});
	const make = (
		seat: number | null,
		title: string,
		parts: Part[],
		ms: number,
		o: Partial<Step> = {}
	) => [{ id, seat, title, focus: [], parts, ms, ...o } satisfies Step];
	const counts = (s: number, n: number, at: number): Part[] => [
		{
			kind: 'cue',
			at,
			cues: countUp(n, { tick: 'mainline.point', per: 1 }, voiceOf(s, t.me, seats)).map(
				(c) => c.cue
			)
		},
		{ kind: 'tag', at, seat: s, anchor: scoreAt(s), text: `+${n}` }
	];

	switch (e.type) {
		case 'tookRow':
			return make(
				e.seat,
				`${does(e.seat, 'take')} ${e.card === 'orange' ? 'an' : 'a'} ${cardName(e.card)}${e.card ? ' card' : ''}`,
				[fly(e.seat, [`[data-row="${e.slot}"]`], e.card), cue(e.seat, 'mainline.card')],
				1100
			);
		case 'tookDeck':
			return make(
				e.seat,
				`${does(e.seat, 'take')} a card from the deck`,
				[fly(e.seat, ['[data-deck]'], undefined), cue(e.seat, 'mainline.card')],
				1000
			);
		case 'rowCleared':
			return make(null, 'Three locomotives: five new cards', [cue(null, 'mainline.card')], 1200);
		case 'claimed': {
			const len = RULES.routes[e.route].len;
			const rolled = 200 + len * ROLL_MS;
			return make(
				e.seat,
				`${does(e.seat, 'build')} ${routeName(e.route)}`,
				[
					{
						kind: 'board',
						at: 0,
						ms: rolled + 1300,
						data: { kind: 'roll', route: e.route, seat: e.seat } satisfies Scene
					},
					...Array.from({ length: len }, (_, i) =>
						cue(e.seat, 'mainline.train', 200 + i * ROLL_MS, 2 ** (CLIMB[i] / 24))
					),
					...counts(e.seat, e.points, rolled)
				],
				rolled + 1400,
				{
					sub: `${payText(e.cards)}, ${e.points} ${e.points === 1 ? 'point' : 'points'}`,
					focus: [routeAt(e.route)]
				}
			);
		}
		case 'dug': {
			const colour = e.cards.find((c) => c !== null) ?? null;
			const shown = 500 + e.turned.length * TURN_MS;
			const scene: Scene = {
				kind: 'dig',
				route: e.route,
				turned: e.turned,
				colour,
				extra: e.extra
			};
			return make(
				e.seat,
				`${does(e.seat, 'dig')} ${routeName(e.route)}`,
				[
					{ kind: 'board', at: 0, ms: shown + 1300, data: scene },
					cue(e.seat, 'mainline.tunnel'),
					...e.turned.map((c, i) =>
						cue(
							e.seat,
							c === null || c === colour ? 'mainline.fail' : 'mainline.card',
							500 + i * TURN_MS
						)
					)
				],
				shown + 1300,
				{
					sub: e.extra
						? `${e.extra} more ${e.extra === 1 ? 'card' : 'cards'} to pay`
						: 'Nothing more to pay',
					focus: [routeAt(e.route), '[data-dig]']
				}
			);
		}
		case 'leftTunnel':
			return make(
				e.seat,
				`${does(e.seat, 'leave')} the tunnel`,
				[cue(e.seat, 'mainline.fail')],
				1300,
				{ sub: `${routeName(e.route)} stays free`, focus: [routeAt(e.route)] }
			);
		case 'built':
			return make(
				e.seat,
				`${does(e.seat, 'build')} a station in ${city(e.city)}`,
				[
					{
						kind: 'board',
						at: 0,
						ms: 1700,
						data: { kind: 'station', city: e.city, seat: e.seat } satisfies Scene
					},
					cue(e.seat, 'mainline.station', 150),
					{ kind: 'ring', at: 350, anchors: [cityAt(e.city)], seat: e.seat }
				],
				1800,
				{ sub: payText(e.cards), focus: [cityAt(e.city)] }
			);
		case 'drewTickets':
			return make(
				e.seat,
				`${does(e.seat, 'draw')} ${e.count} ${e.count === 1 ? 'ticket' : 'tickets'}`,
				[
					{
						kind: 'fly',
						at: 40,
						from: ['[data-tickets]'],
						to: [matAt(e.seat)],
						seat: e.seat,
						icon: MS.of.ticket.glyph.d
					},
					cue(e.seat, 'mainline.ticket')
				],
				1100
			);
		case 'keptTickets':
			return make(
				e.seat,
				`${does(e.seat, 'keep')} ${e.count} ${e.count === 1 ? 'ticket' : 'tickets'}`,
				[cue(e.seat, 'mainline.ticket')],
				900
			);
		case 'passed':
			return make(e.seat, `${does(e.seat, 'pass', 'passes')}`, [], 700);
		case 'lastRound':
			return make(null, 'Last round', [cue(null, 'mainline.last')], 1900, {
				sub: `${t.who(e.seat)} ${you(e.seat) ? 'have' : 'has'} 2 trains or fewer left: everyone gets one more turn`,
				focus: [matAt(e.seat)]
			});
	}
}

export const endCue = (won: boolean): Cue => outcomeCue(won);
