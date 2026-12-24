/**
 * What each thing that happens looks like: what flies from where to where, when it lands, and what is
 * said about it. `story.ts` puts them on the board, one after the other. Pure.
 */
import { CLIMB, countUp, voiceOf } from '#lib/audio/cue.js';
import type { Part } from '#lib/design/motion/story.js';
import type { Event, Food, Habitat, PublicView, Spot } from '#lib/engine/hedgerow.js';
import { bird, RULES, spotKey } from './data.js';
import type { Told } from './grouped.js';
import { TWITCHER } from './mat.js';
import { paint } from './paint.js';
import type { Teller } from './story.js';
import { HS } from './symbols.js';
import { HABITAT_NAME } from './text.js';

const FLIGHT = 750;
/** A bird is read before it flies. */
const READ_BIRD = 1300;
/** Several of a thing leave one after the other. */
const NEXT = 190;

export const matAt = (s: number) => `[data-mat-seat="${s}"]`;
const bandAt = (s: number, what: string) => `[data-band="${s}"] [data-band-${what}]`;
export const spotAt = (s: Spot) => `[data-spot="${spotKey(s)}"]`;
const headAt = (h: Habitat) => `[data-use="${h}"]`;
const pathAt = (slot: number) => `[data-path="${slot}"]`;
const DECK = '[data-deck]';
const PILE = ['[data-discards]', DECK];
const FEEDER = '[data-feeder]';

const count = (n: number) => Array.from({ length: n }, (_, i) => i);
/** The next note up for the next of the same thing. */
const climb = (i: number) => 2 ** (CLIMB[i % CLIMB.length] / 12);
const some = (k: number, one: string, many = `${one}s`) =>
	k === 1 ? `${/^[aeiou]/i.test(one) ? 'an' : 'a'} ${one}` : `${k} ${many}`;
const foods = (k: number, f: Food) => some(k, ...(HS.of[f].name as [string, string]));
const named = (k: number, f: Food) => `${k} ${HS.of[f].name[k === 1 ? 0 : 1]}`;

export interface Where {
	now: PublicView;
	t: Teller;
	/** The habitat in use. */
	row: Habitat | null;
	events: Event[];
	/** Whose turn it was. */
	actor: number | null;
}

/** What one thing is made of. Times are from when it starts, after its bird has stepped up. */
export interface Doing {
	title: string;
	sub?: string;
	parts: Part[];
	/** When each of its things lands: the table shows one more of them. */
	lands?: number[];
	/** When all is done, before what stays to be read. */
	ends: number;
	/** Said beside the bird at work, or `at`, once it lands. */
	says?: string;
	pic?: string;
	at?: string;
	focus?: string[];
	/** The bird lit once it landed, when it isn't the one whose power this is. */
	lit?: string;
	roll?: boolean;
	/** A bird held up large until `till`, then flown to `to` (`Held.svelte`). */
	shows?: { bird: number; to: string[]; till: number };
}

export function whatOf({ e, seats, by }: Told, { now, t }: Where): Doing | null {
	const seat = seats.length === 1 ? seats[0] : null;
	const you = seat === t.me;
	const power = by && bird(by.bird).name;
	/** "You take", "Ada takes", "Everyone takes". */
	const does = (verb: string, s: number | null = seat) => {
		if (seats.length > 1) return `Everyone ${verb}s`;
		return s === null ? '' : `${t.who(s)} ${s === t.me ? verb : `${verb}s`}`;
	};
	const home = 'spots' in e || ('spot' in e && e.spot) ? seat : (by?.seat ?? seat);
	/** Where it comes from: the bird whose power it is, while that is on the board. */
	const source = (...other: string[]) => (by && home === by.seat ? [spotAt(by.spot)] : other);

	const cue = (id: string, at = 0, rate = 1): Part => ({
		kind: 'cue',
		at,
		cues: [{ id, rate, ...(seat === null ? {} : voiceOf(seat, t.me, now.players.length)) }]
	});
	const foodAt = (s: number, f: Food) => [
		...(s === t.me ? [`[data-food="${f}"]`] : []),
		bandAt(s, `food="${f}"`),
		matAt(s)
	];
	const handAt = (s: number) => [
		...(s === t.me ? [`[data-hand="${s}"]`] : []),
		bandAt(s, 'hand'),
		matAt(s)
	];
	const token = (thing: Food | 'egg', from: string[], to: string[], at = 0): Part => ({
		kind: 'fly',
		at,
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
		{ at = 0, hang = 160, s = seat ?? 0 } = {}
	): Part => ({ kind: 'fly', at, from, to, seat: s, img, card: true, hang, ms: FLIGHT + hang });
	const face = (id: number) => paint.bird(id, t.root);
	const back = paint.back('bird', t.root);
	/** When each of `n` things lands, one after the other. */
	const each = (n: number, first = FLIGHT) => count(n).map((i) => first + i * NEXT);
	const last = (at: number[]) => at.at(-1) ?? 0;

	switch (e.type) {
		case 'used': {
			const verb = { copse: 'feed', meadow: 'lay', mere: 'draw' }[e.habitat];
			const n = now.players[e.seat].rows[['copse', 'meadow', 'mere'].indexOf(e.habitat)].length;
			const gets = RULES.yields[['copse', 'meadow', 'mere'].indexOf(e.habitat)][n];
			const what = { copse: ['die', 'dice'], meadow: ['egg', 'eggs'], mere: ['bird', 'birds'] };
			const things = `${gets} ${what[e.habitat][gets === 1 ? 0 : 1]}`;
			return {
				title: `${does(verb)} in the ${HABITAT_NAME[e.habitat]}`,
				sub: `${n ? some(n, 'bird').replace(/^a /, '1 ') : 'No birds'} there: ${things}`,
				parts: [cue(`hedgerow.${e.habitat}`)],
				ends: you ? 200 : 600,
				says: you ? undefined : `${does(verb)}: ${things}`,
				at: headAt(e.habitat),
				focus: [headAt(e.habitat)]
			};
		}
		case 'played': {
			const { name, points } = bird(e.bird);
			const to = spotAt(e.spot);
			const paid = e.food.flatMap((n, i) =>
				count(n).map(() => (['grub', 'seed', 'berry', 'fish', 'vole'] as const)[i])
			);
			const lands = READ_BIRD + FLIGHT;
			const price = [
				...paid.map((f) => token(f, foodAt(e.seat, f), [to])),
				...e.eggs.map((s) => token('egg', [spotAt(s)], [to]))
			].map((p, i) => ({ ...p, at: 250 + i * 110 }));
			return {
				title: `${does('play')} the ${name}`,
				sub: `In the ${HABITAT_NAME[e.spot.habitat]}, for ${some(points, 'point')}`,
				parts: [
					cue('hedgerow.card'),
					...price,
					...(price.length ? [cue('hedgerow.food', 250 + FLIGHT, 0.8)] : []),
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
						text: `+${points}`,
						why: 'bird'
					}
				],
				lands: [lands],
				ends: lands + 200,
				lit: spotKey(e.spot),
				shows: { bird: e.bird, to: [to], till: READ_BIRD },
				focus: [to]
			};
		}
		case 'took':
			return {
				title: `${does(e.spot ? 'store' : 'take')} ${foods(1, e.food)}`,
				sub: by ? undefined : 'From the birdfeeder',
				parts: [
					token(e.food, [FEEDER], e.spot ? [spotAt(e.spot)] : foodAt(e.seat, e.food)),
					cue('hedgerow.food', FLIGHT)
				],
				lands: [FLIGHT],
				ends: FLIGHT,
				says: by ? `+${named(1, e.food)}` : undefined,
				pic: paint.token(e.food, t.root),
				focus: [FEEDER]
			};
		case 'gained': {
			const lands = each(e.count);
			return {
				title: `${does(e.spot ? 'store' : 'gain')} ${foods(e.count, e.food)}`,
				parts: [
					...seats.flatMap((s) =>
						lands.map((at) =>
							token(
								e.food,
								source(FEEDER),
								e.spot ? [spotAt(e.spot)] : foodAt(s, e.food),
								at - FLIGHT
							)
						)
					),
					...lands.map((at, i) => cue('hedgerow.food', at, climb(i)))
				],
				lands,
				ends: last(lands),
				says: `+${named(e.count, e.food)}${seats.length > 1 ? ' each' : ''}`,
				pic: paint.token(e.food, t.root)
			};
		}
		case 'laid': {
			const n = e.spots.length;
			const lands = each(n);
			return {
				title: `${does('lay')} ${n ? some(n, 'egg') : 'no eggs'}`,
				sub: by ? undefined : 'In the nests with room',
				parts: [
					...e.spots.map((s, i) =>
						token('egg', source(headAt('meadow'), matAt(e.seat)), [spotAt(s)], lands[i] - FLIGHT)
					),
					...lands.map((at, i) => cue('hedgerow.egg', at, climb(i)))
				],
				lands,
				ends: last(lands),
				says: by ? `+${n} ${n === 1 ? 'egg' : 'eggs'}` : undefined,
				pic: paint.token('egg', t.root),
				focus: e.spots.map(spotAt)
			};
		}
		case 'drewPath':
			return {
				title: `${does('take')} the ${bird(e.bird).name}`,
				sub: by ? undefined : 'From the bird tray',
				parts: [
					card(face(e.bird), [pathAt(e.slot)], handAt(e.seat), { hang: 550 }),
					cue('hedgerow.card')
				],
				lands: [FLIGHT + 550],
				ends: FLIGHT + 550,
				says: by ? '+1 card' : undefined,
				pic: back,
				focus: [pathAt(e.slot)]
			};
		case 'drewDeck': {
			const lands = each(e.count, FLIGHT + 160);
			return {
				title: `${does('draw')} ${some(e.count, 'bird')} unseen`,
				sub: by ? undefined : 'From the deck',
				parts: [
					...seats.flatMap((s) =>
						lands.map((at) => card(back, [DECK], handAt(s), { at: at - FLIGHT - 160, s }))
					),
					...lands.map((_, i) => cue('hedgerow.card', i * NEXT))
				],
				lands,
				ends: last(lands),
				says: by ? `+${e.count} ${e.count === 1 ? 'card' : 'cards'}` : undefined,
				pic: back,
				focus: [DECK]
			};
		}
		case 'power':
			if (you) return null;
			return {
				title: `The ${bird(e.bird).name} calls`,
				sub: 'Nothing comes of it',
				parts: [],
				ends: 100,
				says: 'Nothing this time',
				focus: [spotAt(e.spot)]
			};
		case 'gave': {
			const { paid } = e;
			if (paid.type === 'card')
				return {
					title:
						e.bird === null
							? `${does('tuck')} a card`
							: `${does('give')} up the ${bird(e.bird).name}`,
					parts: [
						card(
							e.bird === null ? back : face(e.bird),
							handAt(e.seat),
							e.bird === null ? source(DECK) : PILE,
							{ hang: e.bird === null ? 160 : 600 }
						),
						cue('hedgerow.card')
					],
					lands: [FLIGHT + (e.bird === null ? 160 : 600)],
					ends: FLIGHT + (e.bird === null ? 160 : 600)
				};
			const egg = paid.type === 'egg';
			return {
				title: `${does('give')} up ${egg ? 'an egg' : foods(1, paid.of)}`,
				parts: [
					token(
						egg ? 'egg' : paid.of,
						egg ? [spotAt(paid.of)] : foodAt(e.seat, paid.of),
						source(headAt(egg ? 'mere' : 'meadow'))
					),
					cue(egg ? 'hedgerow.egg' : 'hedgerow.food', FLIGHT, 0.8)
				],
				// it leaves at once
				lands: [80],
				ends: FLIGHT,
				says: `−${egg ? '1 egg' : named(1, paid.of)}`,
				pic: paint.token(egg ? 'egg' : paid.of, t.root),
				at: egg ? spotAt(paid.of) : undefined
			};
		}
		case 'tucked': {
			const lands = each(e.count, FLIGHT + 160);
			return {
				title: `${does('tuck')} ${some(e.count, 'card')}`,
				parts: [
					...lands.map((at) => card(back, [DECK], [spotAt(e.spot)], { at: at - FLIGHT - 160 })),
					...lands.map((at, i) => cue('hedgerow.tuck', at, climb(i)))
				],
				lands,
				ends: last(lands),
				says: `+${e.count} tucked`,
				pic: back
			};
		}
		case 'hunted': {
			const { name, span } = bird(e.bird);
			const ends = FLIGHT + 1000;
			return {
				title: e.caught ? `The hunt catches ${some(1, name)}` : `The ${name} gets away`,
				sub: `${power ? `${power}: ` : ''}its wingspan is ${span} cm`,
				parts: [cue('hedgerow.card'), cue(e.caught ? 'hedgerow.tuck' : 'hedgerow.miss', ends)],
				lands: [ends],
				ends,
				says: e.caught ? '+1 tucked' : `Too big: ${span} cm`,
				shows: { bird: e.bird, to: e.caught ? [spotAt(e.spot)] : PILE, till: 1000 },
				pic: back
			};
		}
		case 'searched': {
			const rolled = e.dice.map((d) => (d === 'either' ? 'grub or seed' : d)).join(', ');
			const ends = 700 + (e.found ? FLIGHT : 0);
			return {
				title: e.found ? `Found: ${foods(1, e.food)}` : `No ${HS.of[e.food].name[1]} this time`,
				sub: `${power ? `${power}, ` : ''}rolled ${rolled}`,
				parts: [
					cue('hedgerow.dice'),
					...(e.found
						? [token(e.food, [FEEDER], [spotAt(e.spot)], 700), cue('hedgerow.food', ends)]
						: [cue('hedgerow.miss', ends)])
				],
				lands: [ends],
				ends,
				says: e.found ? `+${named(1, e.food)}` : `No ${HS.of[e.food].name[1]}`,
				pic: paint.token(e.food, t.root)
			};
		}
		case 'studied':
			return {
				title: `${does('keep')} a new field study`,
				parts: [
					card(paint.back('study', t.root), source(DECK), [
						...(you ? ['[data-tut="studies"]'] : []),
						matAt(e.seat)
					]),
					cue('hedgerow.card')
				],
				lands: [FLIGHT + 160],
				ends: FLIGHT + 160,
				says: '+1 field study'
			};
		case 'dealt':
			return {
				title: `${e.birds.length} birds for everyone`,
				sub: e.birds.map((b) => bird(b).name).join(', '),
				parts: [cue('hedgerow.card')],
				ends: 1000
			};
		case 'chose':
			return {
				title: `${does('take')} the ${bird(e.bird).name}`,
				parts: [card(face(e.bird), [DECK], handAt(e.seat), { hang: 600 }), cue('hedgerow.card')],
				lands: [FLIGHT + 600],
				ends: FLIGHT + 600
			};
		case 'dropped': {
			const names = e.birds.map((b) => bird(b).name).join(', ');
			const ends = FLIGHT + 600 + (e.birds.length - 1) * NEXT;
			return {
				title: `${does('discard')} ${some(e.birds.length, 'bird')}`,
				sub: names,
				parts: [
					...e.birds.map((b, i) =>
						card(face(b), handAt(e.seat), PILE, { at: i * NEXT, hang: 600 })
					),
					cue('hedgerow.card')
				],
				lands: [ends],
				ends
			};
		}
		case 'moved': {
			const ends = FLIGHT + 260;
			return {
				title: `${power ? `The ${power}` : 'It'} moves to the ${HABITAT_NAME[e.to.habitat]}`,
				parts: [
					...(by ? [card(face(by.bird), [spotAt(e.from)], [spotAt(e.to)], { hang: 260 })] : []),
					cue('hedgerow.land', ends)
				],
				lands: [ends],
				ends,
				lit: spotKey(e.to),
				focus: [spotAt(e.to)]
			};
		}
		case 'rolled':
			return {
				title: 'The birdfeeder is filled',
				sub: 'All five dice are rolled',
				parts: [cue('hedgerow.dice')],
				ends: 500,
				roll: true,
				focus: [FEEDER]
			};
		case 'round':
			return e.round
				? {
						title: `Round ${e.round + 1}`,
						sub: `${RULES.turns[e.round]} turns each. ${does('start', e.start)}.`,
						parts: [cue('hedgerow.round')],
						ends: 900
					}
				: null;
		case 'twitcherFed':
			return {
				title: `The Twitcher takes ${e.count === 1 ? 'a die' : `${e.count} dice`}`,
				sub: e.face === 'either' ? 'Every grub or seed' : `Every ${e.face}`,
				parts: [cue('hedgerow.food')],
				ends: 500,
				focus: [FEEDER]
			};
		case 'twitcherLaid': {
			const lands = each(e.count);
			return {
				title: `The Twitcher takes ${some(e.count, 'egg')}`,
				parts: [
					...lands.map((at) => token('egg', [headAt('meadow')], [matAt(TWITCHER)], at - FLIGHT)),
					...lands.map((at, i) => cue('hedgerow.egg', at, climb(i)))
				],
				lands,
				ends: last(lands)
			};
		}
		case 'twitcherDrew':
			return {
				title: 'The Twitcher takes a bird unseen',
				parts: [card(back, [DECK], [matAt(TWITCHER)], { s: TWITCHER }), cue('hedgerow.card')],
				lands: [FLIGHT + 160],
				ends: FLIGHT + 160
			};
		case 'twitcherSpotted':
			return {
				title: `The Twitcher spots the ${bird(e.bird).name}`,
				sub: 'It fits their study',
				parts: [
					card(face(e.bird), [pathAt(e.slot)], [matAt(TWITCHER)], { s: TWITCHER, hang: 700 }),
					cue('hedgerow.call')
				],
				lands: [FLIGHT + 700],
				ends: FLIGHT + 700
			};
		case 'twitcherMarked':
			return {
				title: `The Twitcher counts one ${e.by > 0 ? 'more' : 'fewer'}`,
				sub: 'For this round’s goal',
				parts: [cue('hedgerow.count')],
				ends: 300,
				focus: [`[data-survey="${now.round - 1}"]`]
			};
		default:
			return null;
	}
}
