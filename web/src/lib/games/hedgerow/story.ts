/**
 * What just happened at a Hedgerow table, told one thing at a time (docs/motion.md): a bird lands in
 * its reserve, dice and cards go to whoever took them, eggs drop into nests, a power names its bird
 * and lights it. Another player's turn is told on their own reserve. At the end every score is
 * counted along the birds that earned it (`closing.ts`). Pure.
 */
import { CLIMB, countUp, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Part, Step, Story } from '#lib/design/motion/story.js';
import type { Event, Food, Habitat, PublicView, Spot } from '#lib/engine/hedgerow.js';
import { closing, type ScoreScene } from './closing.js';
import { bird, RULES, spotKey } from './data.js';
import { TWITCHER } from './mat.js';
import { paint } from './paint.js';
import { HS } from './symbols.js';
import { HABITAT_NAME } from './text.js';

export interface Teller {
	me: number;
	who: (seat: number) => string;
	root?: string;
}

/** What the table draws itself for a step. */
export type Scene =
	| {
			kind: 'reserve';
			seat: number;
			/** The bird whose power works, or that just came (`spotKey`). */
			lit: string | null;
			/** Not there yet: its card is still in the air. */
			hide: string | null;
	  }
	| { kind: 'roll' }
	| { kind: 'survey'; round: number; counts: number[]; points: number[]; counted: boolean }
	| ScoreScene;

const FLIGHT = 800;
/** A bird is read before it flies. */
const READ_BIRD = 1100;
/** Several of a thing leave one after the other. */
const NEXT = 170;

const matAt = (s: number) => `[data-mat-seat="${s}"]`;
const spotAt = (s: Spot) => `[data-spot="${spotKey(s)}"]`;
const headAt = (h: Habitat) => `[data-use="${h}"]`;
const pathAt = (slot: number) => `[data-path="${slot}"]`;
const DECK = '[data-deck]';
const FEEDER = '[data-feeder]';

const count = (n: number) => Array.from({ length: n }, (_, i) => i);
/** The next note up for the next of the same thing. */
const climb = (i: number) => 2 ** (CLIMB[i % CLIMB.length] / 12);
const some = (k: number, one: string, many = `${one}s`) =>
	k === 1 ? `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}` : `${k} ${many}`;
const foods = (k: number, f: Food) => some(k, ...(HS.of[f].name as [string, string]));

/** The events `now` has that `was` had not seen (the view keeps the latest). */
export function eventsSince(was: PublicView | null, now: PublicView): Event[] {
	if (!was || now.eventCount <= was.eventCount) return [];
	return now.events.slice(-Math.min(now.events.length, now.eventCount - was.eventCount));
}

type Power = Event & { type: 'power' };
/** One thing to tell; `seats` when several players got the same at once. */
interface Told {
	e: Event;
	seats: number[];
	by: Power | null;
	/** The first thing its power does: the bird is heard. */
	first: boolean;
}

/** Whose power each event is, and one entry for what everyone got from the same power. */
function grouped(events: Event[]): Told[] {
	const out: Told[] = [];
	let by: Power | null = null;
	events.forEach((e, i) => {
		if (e.type === 'power') {
			by = e;
			const next = events[i + 1];
			// it does something: that step says whose power it is
			if (next && 'seat' in next && !['power', 'played', 'used'].includes(next.type)) return;
		} else if (['used', 'played', 'planned', 'surveyed', 'round'].includes(e.type)) by = null;
		const last = out.at(-1);
		if (last && by && last.by === by && !last.seats.includes('seat' in e ? e.seat : -1)) {
			const same =
				(e.type === 'gained' &&
					last.e.type === 'gained' &&
					!e.spot &&
					!last.e.spot &&
					e.food === last.e.food &&
					e.count === last.e.count) ||
				(e.type === 'drewDeck' && last.e.type === 'drewDeck' && e.count === last.e.count);
			if (same) return last.seats.push(e.seat);
		}
		const first = !!by && last?.by !== by;
		out.push({ e, seats: 'seat' in e ? [e.seat] : [], by, first });
	});
	return out;
}

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.eventCount < was.eventCount) return null;
	const events = eventsSince(was, now);
	const steps = grouped(events).flatMap((told, i) => {
		const step = tell(told, now, t);
		return step ? [{ id: `${was.eventCount + i}`, ...step }] : [];
	});
	const ends = !was.finals.length && now.finals.length > 0;
	if (ends) steps.push(...closing(now, t));
	if (!steps.length) return null;
	const own = !ends && events.every((e) => 'seat' in e && e.seat === t.me);
	return { steps, summary: steps.map((s) => `${s.title}.`).join(' '), aside: own, own };
}

function tell({ e, seats, by, first }: Told, now: PublicView, t: Teller): Omit<Step, 'id'> | null {
	const seat = seats.length === 1 ? seats[0] : null;
	const you = seat === t.me;
	const everyone = seats.length > 1;
	const power = by && bird(by.bird).name;
	/** "You take", "Ada takes", "Everyone takes". */
	const does = (verb: string, s: number | null = seat) => {
		if (everyone) return `Everyone ${verb}s`;
		return s === null ? '' : `${t.who(s)} ${s === t.me ? verb : `${verb}s`}`;
	};

	/** Where on the board it happens: a spot is in its owner's reserve, a power in its bird's. */
	const home = 'spots' in e || ('spot' in e && e.spot) ? seat : (by?.seat ?? seat);
	/** Where it comes from: the bird whose power it is, while that is on the board. */
	const source = (other: string) => (by && home === by.seat ? spotAt(by.spot) : other);

	const cue = (id: string, at = 0, rate = 1): Part => ({
		kind: 'cue',
		at,
		cues: [{ id, rate, ...(seat === null ? {} : voiceOf(seat, t.me, now.players.length)) }]
	});
	const foodAt = (s: number, f: Food) => [...(s === t.me ? [`[data-food="${f}"]`] : []), matAt(s)];
	const handAt = (s: number) => [...(s === t.me ? [`[data-hand="${s}"]`] : []), matAt(s)];
	const token = (thing: Food | 'egg', from: string[], to: string[], i = 0): Part => ({
		kind: 'fly',
		at: 40 + i * NEXT,
		from,
		to,
		seat: seat ?? 0,
		img: paint.token(thing, t.root),
		bare: true,
		ms: FLIGHT
	});
	const card = (
		img: string,
		from: string[],
		to: string[],
		{ i = 0, hang = 160, s = seat ?? 0 } = {}
	): Part => ({
		kind: 'fly',
		at: 40 + i * NEXT,
		from,
		to,
		seat: s,
		img,
		card: true,
		hang,
		ms: FLIGHT + hang
	});
	const face = (id: number) => paint.bird(id, t.root);
	const back = paint.back('bird', t.root);
	const reserve = (at: number, till: number, lit: string | null, hide: string | null): Part => ({
		kind: 'board',
		at,
		ms: till - at + 60,
		data: { kind: 'reserve', seat: home!, lit, hide } satisfies Scene
	});
	const step = (
		title: string,
		parts: Part[],
		ms: number,
		o: { sub?: string; focus?: string[] } = {}
	): Omit<Step, 'id'> => {
		if (first && e.type !== 'power') parts.push(cue('hedgerow.call'));
		const own = parts.some((p) => p.kind === 'board') || home === null;
		const lit = by && home === by.seat ? spotKey(by.spot) : null;
		return {
			seat,
			title,
			sub: o.sub ?? (power ? `${power}’s power` : undefined),
			focus: o.focus ?? [],
			parts: own ? parts : [reserve(0, ms, lit, null), ...parts],
			ms
		};
	};

	switch (e.type) {
		case 'used': {
			const verb = { copse: 'feed', meadow: 'lay', mere: 'draw' }[e.habitat];
			return step(
				`${does(verb)} in ${HABITAT_NAME[e.habitat]}`,
				[cue(`hedgerow.${e.habitat}`)],
				900,
				{ focus: [headAt(e.habitat)] }
			);
		}
		case 'played': {
			const key = spotKey(e.spot);
			const { name, points } = bird(e.bird);
			const lands = READ_BIRD + FLIGHT;
			return step(
				`${does('play')} ${some(1, name)}`,
				[
					reserve(0, lands, null, key),
					reserve(lands, lands + 1100, key, null),
					card(face(e.bird), handAt(e.seat), [spotAt(e.spot)], { hang: READ_BIRD - 40 }),
					cue('hedgerow.card'),
					cue('hedgerow.land', lands),
					{
						kind: 'cue',
						at: lands + 100,
						cues: countUp(
							points,
							{ tick: 'hedgerow.count', per: 1 },
							voiceOf(e.seat, t.me, now.players.length)
						).map((c) => c.cue)
					},
					{
						kind: 'tag',
						at: lands,
						seat: e.seat,
						anchor: [`${matAt(e.seat)} .score`, matAt(e.seat)],
						text: `+${points}`
					}
				],
				lands + 1100,
				{
					sub: `${HABITAT_NAME[e.spot.habitat]}, ${some(points, 'point')}`,
					focus: [spotAt(e.spot)]
				}
			);
		}
		case 'took':
			return step(
				`${does(e.spot ? 'store' : 'take')} ${foods(1, e.food)}`,
				[
					token(e.food, [FEEDER], e.spot ? [spotAt(e.spot)] : foodAt(e.seat, e.food)),
					cue('hedgerow.food', FLIGHT - 100)
				],
				1000
			);
		case 'gained':
			return step(
				`${does(e.spot ? 'store' : 'gain')} ${foods(e.count, e.food)}`,
				[
					...seats.flatMap((s) =>
						count(e.count).map((i) =>
							token(e.food, [source(FEEDER)], e.spot ? [spotAt(e.spot)] : foodAt(s, e.food), i)
						)
					),
					...count(e.count).map((i) => cue('hedgerow.food', FLIGHT - 100 + i * NEXT, climb(i)))
				],
				900 + e.count * NEXT
			);
		case 'laid':
			return step(
				`${does('lay')} ${e.spots.length ? some(e.spots.length, 'egg') : 'no eggs'}`,
				[
					...e.spots.map((s, i) =>
						token('egg', [source(headAt('meadow')), matAt(e.seat)], [spotAt(s)], i)
					),
					...e.spots.map((_, i) => cue('hedgerow.egg', FLIGHT + i * NEXT, climb(i)))
				],
				1000 + e.spots.length * NEXT,
				{ focus: e.spots.map(spotAt) }
			);
		case 'drewPath':
			return step(
				`${does('take')} the ${bird(e.bird).name}`,
				[card(face(e.bird), [pathAt(e.slot)], handAt(e.seat), { hang: 500 }), cue('hedgerow.card')],
				1450
			);
		case 'drewDeck':
			return step(
				`${does('draw')} ${some(e.count, 'bird')} unseen`,
				[
					...seats.flatMap((s) =>
						count(e.count).map((i) => card(back, [DECK], handAt(s), { i, s }))
					),
					...count(e.count).map((i) => cue('hedgerow.card', i * NEXT))
				],
				1000 + e.count * NEXT
			);
		case 'power':
			if (you) return null;
			return step(`${bird(e.bird).name} calls`, [cue('hedgerow.call')], 900, {
				sub: 'Nothing comes of it',
				focus: [spotAt(e.spot)]
			});
		case 'gave': {
			const { paid } = e;
			if (paid.type === 'card')
				return step(
					`${does('give')} up a bird card`,
					[card(back, handAt(e.seat), [source(headAt('copse'))]), cue('hedgerow.card')],
					1050
				);
			const egg = paid.type === 'egg';
			return step(
				`${does('give')} up ${egg ? 'an egg' : foods(1, paid.of)}`,
				[
					token(egg ? 'egg' : paid.of, egg ? [spotAt(paid.of)] : foodAt(e.seat, paid.of), [
						source(headAt(egg ? 'mere' : 'meadow'))
					]),
					cue(egg ? 'hedgerow.egg' : 'hedgerow.food', 0, 0.8)
				],
				950
			);
		}
		case 'tucked':
			return step(
				`${does('tuck')} ${some(e.count, 'card')}`,
				[
					...count(e.count).map((i) => card(back, [DECK], [spotAt(e.spot)], { i })),
					...count(e.count).map((i) => cue('hedgerow.tuck', FLIGHT + i * NEXT, climb(i)))
				],
				1100 + e.count * NEXT
			);
		case 'hunted': {
			const { name, span } = bird(e.bird);
			return step(
				e.caught ? `The hunt catches ${some(1, name)}` : `The ${name} gets away`,
				[
					card(face(e.bird), [DECK], [e.caught ? spotAt(e.spot) : DECK], { hang: 900 }),
					cue('hedgerow.card'),
					cue(e.caught ? 'hedgerow.tuck' : 'hedgerow.miss', 1500)
				],
				2050,
				{ sub: `${power ? `${power}: ` : ''}its wingspan is ${span} cm` }
			);
		}
		case 'searched': {
			const rolled = e.dice.map((d) => (d === 'either' ? 'grub or seed' : d)).join(', ');
			return step(
				e.found ? `Found: ${foods(1, e.food)}` : `No ${HS.of[e.food].name[1]} this time`,
				[
					cue('hedgerow.dice'),
					...(e.found
						? [token(e.food, [FEEDER], [spotAt(e.spot)], 3), cue('hedgerow.food', 1250)]
						: [cue('hedgerow.miss', 700)])
				],
				1800,
				{ sub: `${power ? `${power}, ` : ''}rolled ${rolled}` }
			);
		}
		case 'studied':
			return step(
				`${does('keep')} a new field study`,
				[
					card(
						paint.back('study', t.root),
						[source(DECK)],
						[...(you ? ['[data-tut="studies"]'] : []), matAt(e.seat)]
					),
					cue('hedgerow.card')
				],
				1150
			);
		case 'dealt':
			return step(`${e.birds.length} birds for everyone`, [cue('hedgerow.card')], 1500, {
				sub: e.birds.map((b) => bird(b).name).join(', ')
			});
		case 'chose':
			return step(
				`${does('take')} the ${bird(e.bird).name}`,
				[card(face(e.bird), [DECK], handAt(e.seat), { hang: 600 }), cue('hedgerow.card')],
				1550
			);
		case 'dropped':
			return step(
				`${does('drop')} ${some(e.count, 'bird')}`,
				[card(back, handAt(e.seat), [DECK]), cue('hedgerow.card')],
				1050
			);
		case 'moved':
			return step(
				`${power ?? 'It'} moves to ${HABITAT_NAME[e.to.habitat]}`,
				[
					reserve(0, FLIGHT + 300, null, spotKey(e.to)),
					reserve(FLIGHT + 300, 1900, spotKey(e.to), null),
					...(by ? [card(face(by.bird), [spotAt(e.from)], [spotAt(e.to)], { hang: 260 })] : []),
					cue('hedgerow.land', FLIGHT + 300)
				],
				1900,
				{ focus: [spotAt(e.to)] }
			);
		case 'rolled':
			return step(
				'The feeder is filled',
				[
					{ kind: 'board', at: 0, ms: 900, data: { kind: 'roll' } satisfies Scene },
					cue('hedgerow.dice')
				],
				950,
				{ sub: '', focus: [FEEDER] }
			);
		case 'surveyed': {
			const scene = (at: number, ms: number, counted: boolean): Part => ({
				kind: 'board',
				at,
				ms: ms + 60,
				data: { ...e, kind: 'survey', counted } satisfies Scene
			});
			return step(
				`Round ${e.round + 1}: the survey`,
				[
					scene(0, 1600, false),
					scene(1600, 2200, true),
					{
						kind: 'cue',
						at: 1600,
						cues: countUp(Math.max(...e.points), { tick: 'hedgerow.count', per: 1 }).map(
							(c) => c.cue
						)
					}
				],
				3800
			);
		}
		case 'round':
			return e.round
				? step(`Round ${e.round + 1}`, [cue('hedgerow.round')], 1600, {
						sub: `${RULES.turns[e.round]} turns each. ${does('start', e.start)}.`
					})
				: null;
		case 'twitcherFed':
			return step(
				`The Twitcher takes ${e.count === 1 ? 'a die' : `${e.count} dice`}`,
				[cue('hedgerow.food')],
				1200,
				{ sub: e.face === 'either' ? 'Every grub or seed' : `Every ${e.face}`, focus: [FEEDER] }
			);
		case 'twitcherLaid':
			return step(
				`The Twitcher takes ${some(e.count, 'egg')}`,
				[
					...count(e.count).map((i) => token('egg', [headAt('meadow')], [matAt(TWITCHER)], i)),
					...count(e.count).map((i) => cue('hedgerow.egg', FLIGHT + i * NEXT, climb(i)))
				],
				1000 + e.count * NEXT
			);
		case 'twitcherDrew':
			return step(
				'The Twitcher takes a bird unseen',
				[card(back, [DECK], [matAt(TWITCHER)], { s: TWITCHER }), cue('hedgerow.card')],
				1150
			);
		case 'twitcherSpotted':
			return step(
				`The Twitcher spots the ${bird(e.bird).name}`,
				[
					card(face(e.bird), [pathAt(e.slot)], [matAt(TWITCHER)], { s: TWITCHER, hang: 700 }),
					cue('hedgerow.call')
				],
				1700,
				{ sub: 'It fits their study' }
			);
		case 'twitcherMarked':
			return step(
				`The Twitcher counts one ${e.by > 0 ? 'more' : 'fewer'}`,
				[cue('hedgerow.count')],
				1100,
				{ sub: 'In this round’s survey', focus: [`[data-survey="${now.round - 1}"]`] }
			);
		case 'kept':
		case 'planned':
		case 'refilled':
			return null;
	}
}

export const endCue = (won: boolean): Cue => outcomeCue(won);
