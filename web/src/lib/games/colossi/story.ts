/**
 * What just happened at a Colossi table (docs/motion.md): everyone's cards turn over together, each
 * at its city; then what they paid and got; then, when an age ends, your two conflicts one at a time
 * and everybody else's; and after the last age every score is counted (`closing.ts`). Pure.
 */
import { countUp, OTHERS, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Part, Step, Story } from '#lib/design/motion/story.js';
import type { CityView, Event, Play, PublicView } from '#lib/engine/colossi.js';
import { closing, type CountScene } from './closing.js';
import { AGES, building, leftOf, passesLeft, rightOf } from './data.js';
import { coinsText, listed } from './words.js';

export interface Teller {
	me: number;
	who: (seat: number) => string;
}

/** Two neighbours' armies compared. */
export interface Clash {
	seats: [number, number];
	arms: [number, number];
	points: [number, number];
}

/** What the table draws itself for a step. */
export type Scene =
	| { kind: 'picks'; age: number; plays: Play[] }
	| { kind: 'war'; clashes: Clash[] }
	| { kind: 'age'; age: number; to: number }
	| CountScene;

/** The cities as they stood before a pick (`picks`) or before the conflicts (`war`). */
export type HeldCities = CityView[];

const does = (t: Teller, s: number, mine: string, theirs = `${mine}s`) =>
	`${t.who(s)} ${s === t.me ? mine : theirs}`;
const statAt = (s: number, what: string) => [`[data-mat-seat="${s}"] [data-stat="${what}"]`];
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** "You build Dye Vats", "Ada raises stage 2", "Basil sells a card". */
export function playText(p: Play, t: Teller): string {
	switch (p.deed.type) {
		case 'built':
			return does(t, p.seat, 'build') + ` ${building(p.deed.building).name}`;
		case 'raised':
			return does(t, p.seat, 'raise') + ` stage ${p.deed.stage + 1}`;
		case 'sold':
			return does(t, p.seat, 'sell') + ' a card';
	}
}
/** What a pick did to its player's coins. */
export const netCoins = (p: Play) => p.gained + p.earned - p.fee - p.pay.left - p.pay.right;

/** What most of those coins were for, in a word. */
export function coinsFor(p: Play): string {
	if (netCoins(p) < 0) return p.pay.left + p.pay.right > p.fee ? 'goods' : 'price';
	if (p.earned > p.gained) return 'goods sold';
	return p.deed.type === 'sold' ? 'card sold' : p.deed.type === 'raised' ? 'stage' : 'building';
}

/** The events `now` has that `was` had not. */
export const eventsSince = (was: PublicView | null, now: PublicView): Event[] =>
	was ? now.events.slice(was.events.length) : [];

const pointsFor = (c: CityView, age: number, foe: number) =>
	c.conflicts.find((x) => x.age === age && x.foe === foe)?.points ?? 0;

/** Every pair of neighbours after an age: yours first (left, then right), then the others round the table. */
export function clashesOf(now: PublicView, age: number, arms: number[], me: number): Clash[] {
	return Array.from({ length: now.seats }, (_, i) => {
		const a = i === 1 ? rightOf(me, now.seats) : i === 0 ? me : leftOf(me, now.seats) + i - 2;
		const [x, y] = [a % now.seats, leftOf(a % now.seats, now.seats)];
		return {
			seats: [x, y],
			arms: [arms[x], arms[y]],
			points: [pointsFor(now.cities[x], age, y), pointsFor(now.cities[y], age, x)]
		};
	});
}

/** The cities as they stand once the picks are told but no conflict of this update is. */
function beforeWar(was: PublicView, now: PublicView): HeldCities {
	return now.cities.map((c, s) => {
		const old = was.cities[s].conflicts;
		const since = c.conflicts.slice(old.length).reduce((n, x) => n + x.points, 0);
		return { ...c, conflicts: old, points: c.points - since };
	});
}

/** How long the cards of a pick are read, by how many there are. */
const readMs = (plays: number) => 1100 + plays * 150;
const CLASH_MS = 1700;

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.events.length < was.events.length) return null;
	const events = eventsSince(was, now);
	const steps = events.flatMap((e, i): Step[] => {
		const id = `${was.events.length + i}`;
		if (e.type === 'picks') return [picks(e, was, t, id)];
		if (e.type === 'war') return war(e, was, now, t, id);
		return [age(e.age, now, t, id)];
	});
	if (!was.finals.length && now.finals.length) steps.push(...closing(now, t));
	if (!steps.length) return null;
	return { steps, summary: linesFor(was, now, t).join('. ') };
}

function picks(e: Extract<Event, { type: 'picks' }>, was: PublicView, t: Teller, id: string): Step {
	const seats = was.seats;
	const read = readMs(e.plays.length);
	const mine = e.plays.find((p) => p.seat === t.me);
	const others = e.plays.filter((p) => p !== mine);
	const cue = (at: number, cues: Cue[]): Part => ({ kind: 'cue', at, cues });
	// one sound for each kind of deed: yours full, the others' together
	const sound = (p: Play) =>
		`colossi.${{ built: 'build', raised: 'raise', sold: 'card' }[p.deed.type]}`;
	const heard = new Set(mine ? [sound(mine)] : []);
	const rest = others.map(sound).filter((s) => !heard.has(s) && heard.add(s));
	const got = mine ? netCoins(mine) : 0;
	return {
		id: `picks-${id}`,
		seat: null,
		title: mine ? playText(mine, t) : 'Everyone shows their card',
		sub:
			others.length > 3
				? `${others.length} others show theirs`
				: listed(others.map((p) => playText(p, t))),
		focus: [],
		hold: { picks: was.cities satisfies HeldCities },
		parts: [
			{
				kind: 'board',
				at: 0,
				ms: read,
				data: { kind: 'picks', age: e.age, plays: e.plays } satisfies Scene
			},
			cue(0, [{ id: 'colossi.reveal' }]),
			{ kind: 'reveal', at: read, keys: ['picks'] },
			cue(read, [
				...(mine ? [{ id: sound(mine) }] : []),
				...rest.map((s, i) => ({ id: s, gain: OTHERS, delay: 0.1 * (i + 1) }))
			]),
			// money changes hands all at once
			...e.plays.flatMap((p): Part[] => {
				const n = netCoins(p);
				return n
					? [
							{
								kind: 'tag',
								at: read,
								seat: p.seat,
								anchor: statAt(p.seat, 'coins'),
								text: signed(n),
								why: coinsFor(p)
							}
						]
					: [];
			}),
			...(got > 0
				? [
						cue(
							read + 150,
							countUp(got, { tick: 'colossi.coin', per: 1 }, voiceOf(t.me, t.me, seats)).map(
								(c) => c.cue
							)
						)
					]
				: [])
		],
		ms: read + 1000
	};
}

function war(
	e: Extract<Event, { type: 'war' }>,
	was: PublicView,
	now: PublicView,
	t: Teller,
	id: string
): Step[] {
	const clashes = clashesOf(now, e.age, e.arms, t.me);
	const held = { war: beforeWar(was, now) };
	const tags = (c: Clash, at: number): Part[] =>
		c.seats.flatMap((s, i) =>
			c.points[i]
				? [
						{
							kind: 'tag',
							at,
							seat: s,
							anchor: [...statAt(s, 'victory'), ...statAt(s, 'strength')],
							text: signed(c.points[i]),
							why: c.points[i] > 0 ? 'victory' : 'defeat'
						} as Part
					]
				: []
		);
	const yours = clashes.slice(0, 2).map((c, i): Step => {
		const me = c.seats[0] === t.me ? 0 : 1;
		const [mine, theirs] = [c.arms[me], c.arms[1 - me]];
		const foe = c.seats[1 - me];
		const got = c.points[me];
		return {
			id: `war-${id}-${i}`,
			seat: t.me,
			title:
				mine === theirs
					? `You and ${t.who(foe)} draw`
					: `You ${mine > theirs ? 'beat' : 'lose to'} ${t.who(foe)}`,
			sub: `${mine} strength against ${theirs}: ${got ? `${signed(got)} ${Math.abs(got) === 1 ? 'point' : 'points'}` : 'no points'}`,
			focus: [`[data-mat-seat="${foe}"]`, '[data-clash]'],
			hold: held,
			parts: [
				{ kind: 'board', at: 0, ms: CLASH_MS, data: { kind: 'war', clashes: [c] } satisfies Scene },
				{ kind: 'cue', at: 0, cues: [{ id: 'colossi.war' }] },
				...tags(c, 650),
				{
					kind: 'cue',
					at: 650,
					cues:
						mine === theirs ? [] : [{ id: mine > theirs ? 'colossi.victory' : 'colossi.defeat' }]
				}
			],
			ms: CLASH_MS
		};
	});
	const rest = clashes.slice(2);
	const ms = 1100 + rest.length * 450;
	return [
		...yours,
		{
			id: `war-${id}-rest`,
			seat: null,
			title: rest.length > 1 ? 'The others’ conflicts' : 'Their own conflict',
			sub: 'Every city fights both its neighbours.',
			focus: [],
			hold: held,
			parts: [
				{ kind: 'reveal', at: 0, keys: ['war'] },
				{ kind: 'board', at: 0, ms, data: { kind: 'war', clashes: rest } satisfies Scene },
				{ kind: 'cue', at: 0, cues: [{ id: 'colossi.war', gain: OTHERS }] }
			],
			ms
		}
	];
}

function age(n: number, now: PublicView, t: Teller, id: string): Step {
	const to = (passesLeft(n) ? leftOf : rightOf)(t.me, now.seats);
	return {
		id: `age-${id}`,
		seat: null,
		title: AGES[n - 1],
		sub: `Hands go to the ${passesLeft(n) ? 'left' : 'right'}: yours to ${t.who(to)}.`,
		focus: [],
		parts: [
			{ kind: 'board', at: 0, ms: 1700, data: { kind: 'age', age: n, to } satisfies Scene },
			{ kind: 'cue', at: 0, cues: [{ id: 'colossi.age' }] }
		],
		ms: 1700
	};
}

/** The update in full sentences, for the log and for reduced motion. */
export function linesFor(was: PublicView | null, now: PublicView, t: Teller): string[] {
	return eventsSince(was, now).flatMap((e) => {
		if (e.type === 'age') return [`${AGES[e.age - 1]} begins`];
		if (e.type === 'picks')
			return e.plays.map((p) => {
				const n = netCoins(p);
				return playText(p, t) + (n ? ` (${n < 0 ? '−' : '+'}${coinsText(Math.abs(n))})` : '');
			});
		return clashesOf(now, e.age, e.arms, t.me).map((c) => {
			const [a, b] = c.arms;
			if (a === b) return `${t.who(c.seats[0])} and ${t.who(c.seats[1])} draw, ${a} strength each`;
			const [w, l] = a > b ? [0, 1] : [1, 0];
			const [win, lose] = [c.seats[w], c.seats[l]];
			return `${does(t, win, 'beat')} ${lose === t.me ? 'you' : t.who(lose)}, ${c.arms[w]} to ${c.arms[l]}`;
		});
	});
}

export const endCue = (won: boolean): Cue => outcomeCue(won);
