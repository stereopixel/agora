/**
 * The end of the game told one score at a time (docs/motion.md): for each player, the lowest total
 * first, their routes, every ticket, the stations they kept, and last the longest line. Each step
 * says what is being counted (`ScoreTold`), draws on the map what earned it (`Trail`), and only
 * then adds its points. Pure.
 */
import { CLIMB, voiceOf } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/mainline.js';
import { city, RULES, routeName, ticketName } from './data.js';
import type { Teller } from './story.js';
import { lentOn, lineTrail, spacesOn, ticketTrail, type Trail } from './trail.js';

/** One thing that scores. */
export type Scored =
	| { of: 'routes'; count: number }
	| { of: 'ticket'; ticket: number; ok: boolean; nth: number; count: number; how: string }
	| { of: 'stations'; left: number }
	| { of: 'line'; longest: number };

export interface ScoreScene {
	kind: 'score';
	seat: number;
	what: Scored;
	points: number;
	/** What earned it, to draw on the map. */
	trail: Trail | null;
	/** How long the drawing takes (ms). */
	draw: number;
	/** The points have been added: `totals` has them. */
	counted: boolean;
	/** Every seat's points so far. */
	totals: number[];
	/** What this player has been given so far. */
	list: { label: string; points: number }[];
	/** What the bar says until it counts: not yet how it went. */
	caption: string;
	/** What a phone's camera frames (selectors). */
	look: string[];
}

/** Read first, then watch it drawn, then see it count; what needs no drawing goes quicker. */
export const READ = 700;
const AFTER = 1250;
const QUICK = { read: 500, after: 950 };
/** Lit while it is told: the whole map (the board fades what doesn't count) and the card. */
const LIT = ['.ml-stage', '[data-score-told]'];
/** A moment more than each part lasts, so the next one takes over with nothing in between. */
const OVERLAP = 60;
const drawMs = (t: Trail) => Math.min(1900, 450 + spacesOn(t) * 70);

export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const plural = (n: number, one: string) => `${n} ${one}${Math.abs(n) === 1 ? '' : 's'}`;

export function closing(now: PublicView, t: Teller): Step[] {
	const seats = now.players.length;
	const totals = now.finals.map((f) => f.routes);
	const out: Step[] = [];
	let list: ScoreScene['list'] = [];
	const whose = (s: number) => (s === t.me ? 'your' : `${t.who(s)}’s`);
	const Whose = (s: number) => whose(s).replace(/^your/, 'Your');

	const add = (
		seat: number,
		what: Scored,
		points: number,
		words: { label: string; title: string; sub: string },
		o: { trail?: Trail | null; routes?: number[]; cities?: number[]; cue: string; climb?: number }
	) => {
		const trail = o.trail ?? null;
		const draw = trail ? drawMs(trail) : 0;
		const quick = what.of === 'routes' || what.of === 'stations';
		const hit = quick ? QUICK.read : READ + (trail ? draw : 500);
		const after = quick ? QUICK.after : AFTER;
		const { label, ...said } = words;
		if (what.of === 'routes') list = [];
		const listed = list;
		list = [...list, { label, points }];
		const before = [...totals];
		// their routes counted as they were built: the sum starts from them
		if (what.of !== 'routes') totals[seat] += points;
		const look = [
			...(trail?.routes ?? o.routes ?? []).map((r) => `[data-route="${r}"]`),
			...(trail ? [trail.cities[0], trail.cities.at(-1)!] : (o.cities ?? [])).map(
				(c) => `[data-city="${c}"]`
			)
		];
		const caption = said.title.replace(/: [^:]*$/, '');
		const scene = { kind: 'score', seat, what, points, trail, draw, look, caption } as const;
		const sums = [...totals];
		const given = list;
		const voice = voiceOf(seat, t.me, seats);
		const board = (at: number, ms: number, counted: boolean): Part => ({
			kind: 'board',
			at,
			ms: ms + OVERLAP,
			data: {
				...scene,
				counted,
				totals: counted ? sums : before,
				list: counted ? given : listed
			} satisfies ScoreScene
		});
		out.push({
			id: `end-${out.length}`,
			seat,
			...said,
			focus: LIT,
			parts: [
				board(0, hit, false),
				...(trail?.routes ?? []).map((_, i, all): Part => ({
					kind: 'cue',
					at: READ + (i * draw) / all.length,
					cues: [{ id: 'mainline.train', ...voice, rate: 2 ** (Math.min(i, 12) / 24) }]
				})),
				board(hit, after, true),
				{
					kind: 'cue',
					at: hit,
					cues: [
						{
							id: o.cue,
							...voice,
							rate: 2 ** (CLIMB[Math.min(o.climb ?? 0, CLIMB.length - 1)] / 12)
						}
					]
				}
			],
			ms: hit + after
		});
	};

	const order = now.finals
		.map((_, s) => s)
		.sort((a, b) => now.finals[a].total - now.finals[b].total);
	for (const seat of order) {
		const f = now.finals[seat];
		const own = now.owners.flatMap((o, i) => (o === seat ? [i] : []));
		add(
			seat,
			{ of: 'routes', count: own.length },
			f.routes,
			{
				label: `${own.length} routes`,
				title: `${Whose(seat)} routes: ${plural(f.routes, 'point')}`,
				sub: 'Counted as they were built.'
			},
			{ routes: own, cue: 'mainline.ticket' }
		);
		// the lost ones first, so it ends on what was won
		const list = [
			...f.tickets.missed.map((ticket) => ({ ticket, ok: false })),
			...f.tickets.done.map((ticket) => ({ ticket, ok: true }))
		];
		list.forEach(({ ticket, ok }, i) => {
			const { a, b, points } = RULES.tickets[ticket];
			const trail = ok ? ticketTrail(now, seat, ticket) : null;
			const lent = lentOn(now, seat, trail).map(
				([c, r]) => `by the station in ${city(c)}, over ${whose(now.owners[r]!)} ${routeName(r)}`
			);
			const how = !ok ? 'Not joined' : lent.length ? `Joined ${lent.join(' and ')}` : 'Joined';
			add(
				seat,
				{ of: 'ticket', ticket, ok, nth: i + 1, count: list.length, how },
				ok ? points : -points,
				{
					label: ticketName(ticket),
					title: `${Whose(seat)} ticket ${ticketName(ticket)}: ${signed(ok ? points : -points)}`,
					sub: `${how}.`
				},
				{
					trail,
					cities: [a, b],
					cue: ok ? 'mainline.stamp' : 'mainline.fail',
					climb: ok ? i - f.tickets.missed.length : 0
				}
			);
		});
		const left = RULES.stations - now.players[seat].stations.length;
		if (left)
			add(
				seat,
				{ of: 'stations', left },
				f.stations,
				{
					label: `${plural(left, 'station')} left`,
					title: `${plural(left, 'station')} ${seat === t.me ? 'you' : t.who(seat)} never built: ${signed(f.stations)}`,
					sub: `${RULES.stationPoints} points each.`
				},
				{ routes: own, cue: 'mainline.station' }
			);
	}
	now.finals.forEach((f, seat) => {
		if (!f.express) return;
		list = [{ label: 'Before', points: f.total - f.express }];
		const { line, longest } = now.players[seat];
		add(
			seat,
			{ of: 'line', longest },
			f.express,
			{
				label: 'Longest line',
				title: `${Whose(seat)} line is the longest: ${signed(f.express)}`,
				sub: `${longest} trains without a break.`
			},
			{ trail: lineTrail(line), routes: line, cue: 'mainline.whistle' }
		);
	});
	return out;
}
