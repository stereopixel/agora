/**
 * What just happened at an Emberholm table, as a story (`design/motion/story.ts`, docs/motion.md):
 * from two views, the steps the `Director` plays one at a time, in the order they happened.
 *
 * - **The roll**: the dice tumble over the island and land; Ashfleet's event die with them.
 * - **What it pays**: everyone at once. The hexes that pay stay bright while the island dims, and
 *   the cards lift off them, edged in their owner's colour, for each owner's hand: the counts climb
 *   (and yours a note up the scale) as they land. They stay by a rival's card, as cards with how
 *   many; yours show on the goods in your hand.
 * - **Cards changing hands**: discards, the robber's theft, trades, the bank, cards bought: the
 *   real cards fly from who gives to who gets, face down where the table can't see them.
 * - **The board**: the robber walks to its hex, pieces fall into place with a callout saying who
 *   built what, a city track fills in a level, the fleet sails, lands and burns.
 *
 * A turn's small moves (building, trading, buying) are asides: they play over the live table, so
 * offers and your own turn go on. A roll and what follows from it is a scene the table waits for.
 *
 * Pure. What a step hasn't told yet is held back by key (`held.ts`); anchors are `data-*` marks
 * on the board, the hand and the players' cards.
 */
import { CLIMB, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import {
	othersFirst,
	type Part,
	type ReceiptItem,
	type Step,
	type Story
} from '#lib/design/motion/story.js';
import { TRACKS, type Progress, type Track } from '#lib/engine/ashfleet.js';
import {
	GOODS,
	countsText,
	type Counts,
	type Dev,
	type Event,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import { since } from '../events.js';
import { builtCaption, captionOf, type Caption, type CaptionCtx } from './captions.js';
import { howMany, netOf, transfersOf, type Part as Item, type Transfer } from './flow.js';
import type { HeldDice, HeldFlow, HeldHex } from './held.js';
import { landingOf, type Landing } from './landing.js';
import { guardPiece, paint, type PieceId, type SeatPiece } from './paint.js';
import { eventCues } from './sounds.js';
import { EH } from './symbols.js';

export interface Seen {
	pub: PublicView | null;
	priv: PrivateView | null;
}
export interface Teller {
	me: number;
	/** "Ada"; "You" for you. */
	who: (seat: number) => string;
	/** The art set's root, for the cards that fly. */
	root: string;
}

/** A piece landing on the island: what, where, and when it starts to fall. */
export interface Drop {
	piece: PieceId;
	corner?: number;
	side?: number;
	/** It stands where guards do. */
	guard?: boolean;
	at: number;
}

/** What the table draws itself while a step plays (`boardPart`). */
export type Scene =
	| { kind: 'roll'; seat: number; dice: [number, number]; face: number | null; ms: number }
	| { kind: 'pay'; hexes: number[] }
	| { kind: 'land'; seat: number; drops: Drop[] }
	| { kind: 'improve'; seat: number; track: Track; level: number; ms: number }
	| { kind: 'landing'; landing: Landing; shield: number | null; ms: number }
	| { kind: 'burn'; seat: number; corner: number }
	| { kind: 'card'; seat: number; dev: Dev | null; progress: Progress | null; ms: number };

// ---- anchors ------------------------------------------------------------------------------------

export const hexAt = (h: number) => `[data-hex="${h}"]`;
export const cornerAt = (c: number) => `[data-corner="${c}"]`;
export const sideAt = (s: number) => `[data-side="${s}"]`;
const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
/** A player's fan of cards; on a phone's small card, which has none, their picture. */
const heldAt = (seat: number) => [
	`${matAt(seat)} [data-held]`,
	`${matAt(seat)} .head > :first-child`,
	matAt(seat)
];
const BANK = ['[data-bank]', '[data-region="board"]'];

// ---- timing (ms at normal pace) -----------------------------------------------------------------

/** The dice are thrown, stop, and stay readable before they go to their corner. */
export const ROLL = { lands: 1250, ms: 2400 };
/** A figure (the robber, a guard) crossing the board. */
const CROSS = 860;
/** Cards changing hands: how long each hangs to be read, its glide, and between two of them. */
const FLIGHT: Pace = { hang: 380, glide: 820, gap: 170 };
/**
 * A payout: every card lifts off its hex a beat after the last (`deal`) and all of them hang there
 * together, face up, until the last has been read (`hang`); then each player's go home, the
 * next player's a `lane` behind, two of one player's a `gap` apart. Who got what stays `rest`.
 */
const PAY = { starts: 250, deal: 50, hang: 850, glide: 1050, lane: 160, gap: 190, rest: 1200 };
interface Pace {
	hang: number;
	glide: number;
	gap: number;
}
/** A piece falling onto the island, to the moment it lands. */
const FALL = 420;
/** Between two pieces built together. */
const NEXT = 320;
/** A city track's level filling in, and how long its card is up. */
const IMPROVE = { fills: 950, ms: 2900 };
const LANDING_MS = 5600;
const CARD_MS = 1900;
/** The most cards one transfer sends into the air; the last one carries the rest. */
const MOST = 6;

// ---- the story ----------------------------------------------------------------------------------

/** Events a turn can go on through: they play over the live table. */
const SMALL = new Set([
	'built',
	'bought',
	'played',
	'harvest',
	'cornered',
	'banked',
	'traded',
	'bonus'
]);
const SMALL_ASH = new Set([
	'palisade',
	'raised',
	'promoted',
	'activated',
	'moved',
	'improved',
	'metropolis',
	'used',
	'dropped',
	'point',
	'took',
	'swapped',
	'factor',
	'cistern'
]);
const SMALL_TIDE = new Set(['ship', 'moved', 'cloth', 'rescued', 'stage', 'raided', 'landfall']);
const isSmall = (e: Event) =>
	e.type === 'ash'
		? SMALL_ASH.has(e.event.type)
		: e.type === 'tide'
			? SMALL_TIDE.has(e.event.type)
			: SMALL.has(e.type);

/** Your own small moves: the table never takes your turn's buttons away for them. */
export const isOwn = (step: Step | null) => !!step?.id.startsWith('own-');

/** The story between two views; null when nothing new happened (or the first view, or a rewind). */
export function storyFor(was: Seen, now: Seen, t: Teller): Story | null {
	if (!was.pub || !now.pub || now.pub.seq < was.pub.seq) return null;
	const events = since(now.pub, was.pub.seq);
	if (!events.length) return turnedUp(was, now, t);
	const aside =
		events.every(isSmall) && was.pub.turn === now.pub.turn && was.pub.phase !== 'opening';
	const own = aside && now.pub.current === t.me;
	const steps = new Telling(was as Told, now as Told, events, t, aside, own).steps();
	if (!steps.length) return null;
	return { steps, summary: summaryOf(steps, t.me), aside, own };
}

/** Reduced motion's line: what each step says, with what you got first after the roll. */
function summaryOf(steps: Step[], me: number): string {
	const line = (x: Step) => `${x.title}${/[.!]$/.test(x.title) ? '' : '.'}`;
	const [first, ...rest] = steps;
	const yours = rest.filter((x) => x.seat === me);
	return [first, ...yours, ...rest.filter((x) => x.seat !== me)].map(line).join(' ');
}

/**
 * The card you stole turns face up a moment after you take it (its share arrives later): the hand
 * is whole again with one card more than it showed.
 */
function turnedUp(was: Seen, now: Seen, t: Teller): Story | null {
	if (!was.priv || !now.priv || was.pub!.phase === 'laying') return null;
	const unknown = (p: PrivateView) => p.hand.some((h) => h.resource === null);
	if (!unknown(was.priv) || unknown(now.priv)) return null;
	const diff = now.priv.counts.map((n, g) => n - was.priv!.counts[g]);
	const good = diff.findIndex((n) => n > 0);
	if (good < 0 || diff.reduce((a, b) => a + Math.abs(b), 0) !== 1) return null;
	const title = `You took ${GOODS[good]}`;
	const goods = diff;
	const hold: HeldFlow = { seat: t.me, field: 'cards', n: 0, goods };
	return {
		steps: [
			{
				id: `own-turned-${now.pub!.seq}`,
				seat: null,
				title,
				focus: [],
				hold: { 'flow:turned': hold },
				parts: [
					{ at: 100, kind: 'reveal', keys: ['flow:turned'] },
					{ at: 100, kind: 'cue', cues: [{ id: 'emberholm.card' }] }
				],
				ms: 1300
			}
		],
		summary: `${title}.`,
		aside: true,
		own: true
	};
}

/** What a receipt calls a thing: the good, or the kind of card nobody else sees the face of. */
const receiptName = (item: Item): string =>
	'good' in item
		? GOODS[item.good]
		: item.card === 'dev'
			? 'dev card'
			: item.card === 'hidden'
				? 'card'
				: item.card;

/** One line of a receipt being added up. */
type Got = Omit<ReceiptItem, 'img'>;

interface Told {
	pub: PublicView;
	priv: PrivateView | null;
}

class Telling {
	#out: Step[] = [];
	#n = 0;
	/** The hold keys handed out so far. */
	#key = 0;
	readonly #named: number | null;

	constructor(
		readonly was: Told,
		readonly now: Told,
		readonly events: Event[],
		readonly t: Teller,
		readonly aside: boolean,
		readonly own: boolean
	) {
		this.#named = this.#nameTheft();
	}

	steps(): Step[] {
		for (let i = 0; i < this.events.length; i++) {
			const e = this.events[i];
			switch (e.type) {
				case 'rolled': {
					const next = this.events[i + 1];
					const face = next?.type === 'ash' && next.event.type === 'event' ? next.event.face : null;
					this.#roll(e, face);
					break;
				}
				case 'produced':
					this.#payout(e);
					break;
				case 'discarded': {
					// one 7's discards that arrive together are one step
					const all = [e];
					for (let n = this.events[i + 1]; n?.type === 'discarded'; n = this.events[++i + 1])
						all.push(n);
					this.#cards(all, all.length > 1 ? 'Half a hand for the 7' : null);
					break;
				}
				case 'built': {
					// a settlement and its road, or two free roads: one step
					const all = [e];
					for (
						let n = this.events[i + 1];
						n?.type === 'built' && n.seat === e.seat;
						n = this.events[++i + 1]
					)
						all.push(n);
					this.#built(all);
					break;
				}
				case 'shortage':
					this.#push({ seat: null, ...this.#say(e), parts: [], ms: 1500 });
					break;
				case 'robber':
					this.#walk(e.seat, 'robber', this.was.pub.robber, e.hex, e);
					break;
				case 'took':
					if (e.got) this.#cards([e]);
					else this.#push({ seat: e.seat, ...this.#say(e), parts: [], ms: 1000 });
					break;
				case 'played':
					this.#card(e, e.seat, e.dev, null);
					break;
				case 'bonus':
					this.#honour(e);
					break;
				case 'won':
					this.#push({
						seat: e.seat,
						...this.#say(e),
						parts: [
							{ at: 100, kind: 'confetti', anchor: matAt(e.seat) },
							{ at: 0, kind: 'cue', cues: [outcomeCue(e.seat === this.t.me)] }
						],
						ms: 2200
					});
					break;
				case 'ash':
					this.#ash(e, i);
					break;
				case 'tide':
					this.#tide(e);
					break;
				default:
					this.#cards([e]);
			}
		}
		return this.#out;
	}

	// ---- helpers ----------------------------------------------------------------------------------

	#push(s: Omit<Step, 'id' | 'focus'> & { focus?: string[] }) {
		this.#out.push({
			...s,
			id: `${this.own ? 'own-' : ''}${this.now.pub.seq}-${this.#n++}`,
			// an aside never dims the table someone may be acting on
			seat: this.aside ? null : s.seat,
			focus: s.focus ?? []
		});
	}
	get #words(): CaptionCtx {
		const { me, who } = this.t;
		return { me, who, terrain: this.now.pub.terrain, named: this.#named };
	}
	#say = (e: Event) => captionOf(e, this.#words);
	#cues = (e: Event): Cue[] => eventCues([e], this.t.me, this.now.pub.seats);
	#voice = (seat: number) => voiceOf(seat, this.t.me, this.now.pub.seats);

	#hands() {
		const count = (p: PublicView) => p.players.map((x) => x.cards);
		return { before: count(this.was.pub), after: count(this.now.pub), named: this.#named };
	}

	/** The good stolen from or by you: what your hand changed by that nothing public explains. */
	#nameTheft(): number | null {
		const { me } = this.t;
		const thefts = this.events.filter((e) => e.type === 'took' && e.got);
		const e = thefts[0];
		if (thefts.length !== 1 || e.type !== 'took' || (e.seat !== me && e.from !== me)) return null;
		if (!this.was.priv || !this.now.priv) return null;
		const h = { ...this.#hands(), named: null };
		const net = netOf(
			this.events.flatMap((x) => transfersOf(x, h)),
			me
		);
		const diff = this.now.priv.counts.map((n, g) => n - this.was.priv!.counts[g] - net[g]);
		const good = diff.findIndex((n) => n !== 0);
		const sure = diff.every((n, g) => g === good || n === 0);
		return sure && good >= 0 && diff[good] === (e.seat === me ? 1 : -1) ? good : null;
	}

	/** Where a part lives in a seat's things: your own card for it, else that player's cards. */
	#place(seat: number | null, item: Item): string[] {
		if (seat === null) return BANK;
		if (seat !== this.t.me) return heldAt(seat);
		if ('good' in item) return [`[data-good="${item.good}"]`, ...heldAt(seat)];
		if (item.card === 'hidden') return ['[data-goods]', ...heldAt(seat)];
		if (item.card === 'shield') return heldAt(seat);
		return ['[data-dev-hand] li:last-child', '[data-goods]', ...heldAt(seat)];
	}

	#picture(item: Item): { img?: string; icon?: string } {
		const { root } = this.t;
		if ('good' in item) return { img: paint.good(root, item.good) };
		if (item.card === 'shield') return { icon: EH.of.shield.glyph.d };
		if (item.card === 'hidden') return { img: paint.card(root, 'back-resource') };
		return { img: paint.card(root, item.card === 'dev' ? 'back' : `back-${item.card}`) };
	}

	/** Holds `n` of an item back from a seat, until its key is revealed. */
	#holdFlow(hold: Record<string, unknown>, seat: number, item: Item, n: number): string {
		const key = `flow:${this.#key++}`;
		const field: HeldFlow['field'] =
			'good' in item || item.card === 'hidden'
				? 'cards'
				: item.card === 'dev'
					? 'devs'
					: item.card === 'shield'
						? 'shields'
						: 'held';
		const goods = 'good' in item ? GOODS.map((_, g) => (g === item.good ? n : 0)) : null;
		hold[key] = { seat, field, n, goods } satisfies HeldFlow;
		return key;
	}

	/**
	 * Flies every card of `transfers` from `at`, one after another, each off its giver's count as
	 * it lifts off and onto its taker's as it lands, with a note a step up the scale. With `lifts`,
	 * each lifts off when that says and in its place there, and waits for its turn to leave.
	 * Returns when the last one lands.
	 */
	#fly(
		parts: Part[],
		hold: Record<string, unknown>,
		transfers: Transfer[],
		at: number,
		{ hang, glide, gap }: Pace,
		lifts?: (hex: number) => { at: number; slot: number }
	) {
		let t = at;
		let end = at;
		const got = new Map<number, number>();
		const receipts = new Map<number, Map<string, Got>>();
		/** `seat`'s receipt with `n` more (or fewer) of `item`. */
		const receipt = (seat: number, item: Item, n: number, when: number) => {
			const mine = receipts.get(seat) ?? new Map<string, Got>();
			receipts.set(seat, mine);
			const img = this.#picture(item).img;
			if (!img) return;
			// your own goods say it themselves, in your hand (`ChangePip`)
			const on = seat === this.t.me && 'good' in item ? `[data-good="${item.good}"]` : undefined;
			mine.set(img, { name: receiptName(item), n: (mine.get(img)?.n ?? 0) + n, on });
			parts.push({
				at: when,
				kind: 'receipt',
				seat,
				who: this.t.who(seat),
				anchor: [matAt(seat)],
				items: [...mine].map(([img, x]) => ({ img, ...x }))
			});
		};
		// a payout keeps a place by a player's card for each thing on its way, and lands on it
		if (lifts)
			for (const tr of transfers)
				for (const item of tr.parts) if (tr.to !== null) receipt(tr.to, item, 0, 0);
		for (const tr of transfers)
			for (const item of tr.parts) {
				const flights = Math.min(item.n, MOST);
				for (let k = 0; k < flights; k++) {
					// the last flight carries whatever is over the most
					const n = k === flights - 1 ? item.n - k : 1;
					if (tr.from !== null)
						parts.push({ at: t, kind: 'reveal', keys: [this.#holdFlow(hold, tr.from, item, -n)] });
					const lift = lifts?.(tr.hex!) ?? { at: t, slot: 0 };
					end = t + hang + glide;
					parts.push({
						at: lift.at,
						ms: end - lift.at,
						hang: t + hang - lift.at,
						slot: lift.slot,
						kind: 'fly',
						from: tr.hex !== undefined ? [hexAt(tr.hex)] : this.#place(tr.from, item),
						to: [
							...(lifts && tr.to !== this.t.me
								? [`[data-got="${tr.to}-${receiptName(item)}"]`]
								: []),
							...this.#place(tr.to, item)
						],
						seat: tr.to ?? tr.from ?? 0,
						card: true,
						...this.#picture(item)
					});
					if (tr.to !== null) {
						const so = got.get(tr.to) ?? 0;
						got.set(tr.to, so + n);
						parts.push({ at: end, kind: 'reveal', keys: [this.#holdFlow(hold, tr.to, item, n)] });
						parts.push({
							at: end,
							kind: 'cue',
							cues: [
								{
									id: 'emberholm.goods',
									...this.#voice(tr.to),
									rate: 2 ** (CLIMB[Math.min(so, CLIMB.length - 1)] / 12),
									gap: 0
								}
							]
						});
						receipt(tr.to, item, n, end);
					} else if (tr.from !== null) receipt(tr.from, item, -n, end);
					t += gap;
				}
			}
		return end;
	}

	// ---- the steps --------------------------------------------------------------------------------

	#roll(e: Extract<Event, { type: 'rolled' }>, face: number | null) {
		const { was } = this;
		const total = e.dice[0] + e.dice[1];
		const paid = this.events.some((x) => x.type === 'produced' && x.gains.length > 0);
		const before: HeldDice = {
			dice: was.pub.dice,
			event: was.pub.ashfleet?.event ?? null,
			turn: was.pub.turn,
			lead: was.pub.lead
		};
		const data: Scene = { kind: 'roll', seat: e.seat, dice: e.dice, face, ms: ROLL.ms };
		this.#push({
			seat: null,
			...this.#say(e),
			...(total !== 7 && !paid && { sub: 'Nobody is paid' }),
			hold: { dice: before },
			parts: [
				{ at: 0, kind: 'board', ms: ROLL.ms, data },
				{ at: 0, kind: 'cue', cues: [{ id: 'dice.roll', ...this.#voice(e.seat) }] },
				{ at: ROLL.ms - 60, kind: 'reveal', keys: ['dice'] }
			],
			ms: ROLL.ms
		});
	}

	/**
	 * Everyone the roll pays, at once: the hexes that pay stay bright while the island dims, every
	 * card lifts off its hex into a fan there to be read, then they glide home, each player's in a
	 * row, onto the place kept for them by their owner's card (or yours in your hand).
	 */
	#payout(e: Extract<Event, { type: 'produced' }>) {
		const all = transfersOf(e, this.#hands());
		const seats = othersFirst(this.now.pub.seats, this.t.me).filter((s) =>
			all.some((tr) => tr.to === s)
		);
		if (!seats.length) return;
		const hold: Record<string, unknown> = {};
		const parts: Part[] = [];
		// the fan over each hex: how many cards lift off it, and how many have
		const cards = (tr: Transfer) => tr.parts.reduce((n, p) => n + Math.min(p.n, MOST), 0);
		const fan = new Map<number, { n: number; up: number }>();
		for (const tr of all) fan.set(tr.hex!, { n: (fan.get(tr.hex!)?.n ?? 0) + cards(tr), up: 0 });
		let dealt = 0;
		const lifts = (hex: number) => {
			const f = fan.get(hex)!;
			const step = Math.min(0.8, 2.4 / Math.max(1, f.n - 1));
			return {
				at: PAY.starts + dealt++ * PAY.deal,
				slot: (f.up++ - (f.n - 1) / 2) * step
			};
		};
		const up = PAY.starts + (all.reduce((n, tr) => n + cards(tr), 0) - 1) * PAY.deal;
		const paid = seats.map((seat, k) => {
			const mine = all.filter((tr) => tr.to === seat);
			const end = this.#fly(parts, hold, mine, up + k * PAY.lane, PAY, lifts);
			const count = mine.reduce((n, tr) => n + howMany(tr.parts), 0);
			// a good haul of yours ends on a bell
			if (count >= 4 && seat === this.t.me)
				parts.push({
					at: end + 80,
					kind: 'cue',
					cues: [{ id: 'emberholm.haul', ...this.#voice(seat) }]
				});
			const got = GOODS.map((_, g) =>
				mine.reduce(
					(n, tr) => n + tr.parts.reduce((m, p) => m + ('good' in p && p.good === g ? p.n : 0), 0),
					0
				)
			);
			return { seat, end, count, got };
		});
		const hexes = [...new Set(all.map((tr) => tr.hex!))];
		const ms = Math.max(...paid.map((p) => p.end)) + PAY.rest;
		parts.unshift({ at: 0, kind: 'board', ms, data: { kind: 'pay', hexes } satisfies Scene });
		this.#push({ seat: null, ...this.#paid(paid), hold, parts, ms });
	}

	/** Yours first: "You get 2 ore", and under it what everyone else got. */
	#paid(paid: { seat: number; count: number; got: Counts }[]): Caption {
		const { me, who } = this.t;
		const mine = paid.find((p) => p.seat === me);
		const rest = paid.filter((p) => p !== mine);
		const others = rest.map((p) => `${who(p.seat)}: ${countsText(p.got)}`).join(' · ');
		const says = (p: (typeof paid)[number]): Caption => {
			const gets = `${who(p.seat)} ${p.seat === me ? 'get' : 'gets'}`;
			const goods = countsText(p.got);
			return goods.length <= 18
				? { title: `${gets} ${goods}` }
				: { title: `${gets} ${p.count} cards`, sub: goods };
		};
		if (mine) {
			const { title, sub } = says(mine);
			const under = [sub, others].filter(Boolean).join(' · ');
			return { title, ...(under && { sub: under }) };
		}
		if (rest.length === 1) return says(rest[0]);
		return { title: `The roll pays ${rest.length} players`, sub: others };
	}

	/** Your hand is lit with your card. */
	#handOf = (seat: number) => (seat === this.t.me ? ['[data-goods]'] : []);

	/** Cards changing hands, as the events say. */
	#cards(events: Event[], title: string | null = null) {
		const h = this.#hands();
		const transfers = events.flatMap((e) => transfersOf(e, h));
		if (!transfers.length) return;
		const e = events[0];
		const theft = e.type === 'took';
		const hold: Record<string, unknown> = {};
		const cue: Cue = theft
			? { id: 'emberholm.steal' }
			: e.type === 'traded'
				? { id: 'emberholm.trade' }
				: { id: 'card.move' };
		const actor = this.#actor(e);
		const parts: Part[] = [{ at: 0, kind: 'cue', cues: [{ ...cue, ...this.#voice(actor) }] }];
		const end = this.#fly(parts, hold, transfers, 150, FLIGHT);
		const seats = [...new Set(transfers.flatMap((tr) => [tr.from, tr.to]))];
		this.#push({
			seat: events.length > 1 ? null : actor,
			...(title ? { title } : this.#say(e)),
			focus: seats.flatMap((s) => (s === null ? [] : [matAt(s), ...this.#handOf(s)])),
			hold,
			parts,
			ms: end + (theft ? 800 : 350)
		});
	}

	#actor(e: Event): number {
		const x = (e.type === 'ash' || e.type === 'tide' ? e.event : e) as {
			seat?: number;
			from?: number;
		};
		return x.seat ?? x.from ?? this.now.pub.current;
	}

	/**
	 * Something changes on the board, held until it does: pieces fall into place one after another
	 * (`drop`), and a callout at the last one says who did what.
	 */
	#lands(
		e: Event,
		seat: number,
		spots: { key: string; was: unknown; anchor: string; drop?: Omit<Drop, 'at'> }[],
		o: { say?: Caption; more?: Part[] } = {}
	) {
		const say = o.say ?? this.#say(e);
		const start = this.own ? 0 : 150;
		const falls = spots.some((s) => s.drop);
		const at = start + (falls ? FALL : 0);
		const last = at + (spots.length - 1) * NEXT;
		const ms = last + (this.own ? 1300 : 1900);
		const parts: Part[] = spots.map((s, k) => ({
			at: at + k * NEXT,
			kind: 'reveal',
			keys: [s.key]
		}));
		if (falls) {
			const drops = spots.flatMap((s, k) => (s.drop ? [{ ...s.drop, at: start + k * NEXT }] : []));
			parts.push({ at: 0, kind: 'board', ms, data: { kind: 'land', seat, drops } satisfies Scene });
		}
		const { anchor, drop } = spots.at(-1)!;
		parts.push({
			at: last,
			kind: 'callout',
			anchor,
			seat,
			text: say.title,
			...(drop && { img: this.#pieceImg(drop.piece, seat) }),
			ms: ms - last
		});
		this.#push({
			seat,
			...say,
			focus: spots.map((s) => s.anchor),
			hold: Object.fromEntries(spots.map((s) => [s.key, s.was])),
			parts: [...parts, { at, kind: 'cue', cues: this.#cues(e) }, ...(o.more ?? [])],
			ms
		});
	}

	#pieceImg = (piece: PieceId, seat: number) =>
		piece === 'palisade'
			? paint.part(this.t.root, piece)
			: paint.piece(this.t.root, piece as SeatPiece, seat);

	/** The guard now on a corner, falling into place there. */
	#guardDrop(c: number): { drop?: Omit<Drop, 'at'> } {
		const g = this.now.pub.ashfleet!.guards[c];
		return g ? { drop: { piece: guardPiece(g.rank, g.active), corner: c, guard: true } } : {};
	}

	/** A guard or a ship goes from one place to another: its figure crosses the board. */
	#crosses(
		e: Event,
		seat: number,
		from: { key: string; was: unknown; anchor: string },
		to: { key: string; was: unknown; anchor: string },
		piece: PieceId
	) {
		const at = this.own ? 0 : 150;
		const land = at + CROSS;
		const ms = land + (this.own ? 1000 : 1500);
		const say = this.#say(e);
		const img = this.#pieceImg(piece, seat);
		this.#push({
			seat,
			...say,
			focus: [from.anchor, to.anchor],
			hold: { [from.key]: from.was, [to.key]: to.was },
			parts: [
				{ at, kind: 'reveal', keys: [from.key] },
				{ at, kind: 'fly', from: [from.anchor], to: [to.anchor], seat, img, bare: true },
				{ at: land, kind: 'reveal', keys: [to.key] },
				{ at: land, kind: 'cue', cues: this.#cues(e) },
				{ at: land, kind: 'callout', anchor: to.anchor, seat, text: say.title, img, ms: ms - land }
			],
			ms
		});
	}

	#built(all: Extract<Event, { type: 'built' }>[]) {
		const { was } = this;
		const [first] = all;
		const spots = all.map((e) =>
			e.piece === 'road'
				? {
						key: `side:${e.at}`,
						was: was.pub.roads[e.at],
						anchor: sideAt(e.at),
						drop: { piece: e.piece, side: e.at }
					}
				: {
						key: `corner:${e.at}`,
						was: was.pub.buildings[e.at],
						anchor: cornerAt(e.at),
						drop: { piece: e.piece, corner: e.at }
					}
		);
		const at = (this.own ? 0 : 150) + FALL;
		this.#lands(first, first.seat, spots, {
			say: builtCaption(all, this.#words),
			more: all
				.slice(1)
				.map((e, k) => ({ at: at + (k + 1) * NEXT, kind: 'cue', cues: this.#cues(e) }))
		});
	}

	/** The robber or the corsair moves: its figure crosses the board. */
	#walk(seat: number, id: 'robber' | 'corsair', from: number, to: number, e: Event) {
		this.#push({
			seat,
			...this.#say(e),
			focus: [hexAt(from), hexAt(to)],
			// it stands on its hex, is nowhere while it crosses, then stands on the new one
			hold: { [`${id}:0`]: from, [`${id}:1`]: -1 },
			parts: [
				{ at: 250, kind: 'reveal', keys: [`${id}:0`] },
				{
					at: 250,
					kind: 'fly',
					from: [hexAt(from)],
					to: [hexAt(to)],
					seat,
					img: paint.part(this.t.root, id),
					bare: true
				},
				{ at: 250 + CROSS, kind: 'reveal', keys: [`${id}:1`] },
				{ at: 250 + CROSS, kind: 'cue', cues: this.#cues(e) }
			],
			ms: CROSS + 950
		});
	}

	/** A card played, held up for everyone else to read (you just read yours). */
	#card(e: Event, seat: number, dev: Dev | null, progress: Progress | null) {
		const mine = seat === this.t.me;
		const ms = mine ? 500 : CARD_MS;
		const data: Scene = { kind: 'card', seat, dev, progress, ms };
		this.#push({
			seat,
			...this.#say(e),
			parts: [
				{ at: 0, kind: 'cue', cues: this.#cues(e) },
				...(mine ? [] : [{ at: 0, kind: 'board', ms, data } as Part])
			],
			ms
		});
	}

	#honour(e: Extract<Event, { type: 'bonus' }>) {
		if (e.seat === null) return this.#push({ seat: null, ...this.#say(e), parts: [], ms: 1100 });
		this.#push({
			seat: e.seat,
			...this.#say(e),
			parts: [
				{ at: 0, kind: 'cue', cues: this.#cues(e) },
				{ at: 150, kind: 'confetti', anchor: matAt(e.seat) },
				{ at: 150, kind: 'stamp', anchor: matAt(e.seat), seat: e.seat }
			],
			ms: 1700
		});
	}

	#ash(e: Extract<Event, { type: 'ash' }>, i: number) {
		const a = e.event;
		const was = this.was.pub.ashfleet!;
		switch (a.type) {
			case 'event': // told with the roll
				return;
			case 'fleet': {
				const key = `fleet:${this.#key++}`;
				return this.#push({
					seat: null,
					...this.#say(e),
					hold: { [key]: a.step - 1 },
					parts: [
						{ at: 200, kind: 'reveal', keys: [key] },
						{ at: 200, kind: 'cue', cues: this.#cues(e) }
					],
					ms: 1300
				});
			}
			case 'attack': {
				const shield = this.events
					.slice(i)
					.flatMap((x) => (x.type === 'ash' && x.event.type === 'shield' ? [x.event.seat] : []));
				const landing = landingOf(a, this.was.pub);
				const data: Scene = { kind: 'landing', landing, shield: shield[0] ?? null, ms: LANDING_MS };
				const key = `fleet:${this.#key++}`;
				return this.#push({
					seat: null,
					...this.#say(e),
					// every guard stands down and the fleet sails off once it has been told
					hold: { guards: was.guards, [key]: was.fleetSteps },
					parts: [
						{ at: 0, kind: 'board', ms: LANDING_MS, data },
						{
							at: 1700,
							kind: 'cue',
							cues: [
								{
									id: a.held
										? 'emberholm.honour'
										: landing.losers.includes(this.t.me)
											? 'ui.lose'
											: 'emberholm.raid'
								}
							]
						},
						{ at: LANDING_MS - 300, kind: 'reveal', keys: ['guards', key] }
					],
					ms: LANDING_MS
				});
			}
			case 'pillaged': {
				const data: Scene = { kind: 'burn', seat: a.seat, corner: a.at };
				return this.#push({
					seat: a.seat,
					...this.#say(e),
					focus: [cornerAt(a.at)],
					hold: { [`corner:${a.at}`]: this.was.pub.buildings[a.at] },
					parts: [
						{ at: 0, kind: 'board', ms: 2300, data },
						{ at: 0, kind: 'cue', cues: [{ id: 'emberholm.burn', ...this.#voice(a.seat) }] },
						{ at: 1200, kind: 'reveal', keys: [`corner:${a.at}`] }
					],
					ms: 2300
				});
			}
			case 'shield':
			case 'drew':
			case 'gave':
			case 'took':
			case 'cistern':
				return this.#cards([e]);
			case 'used':
			case 'point':
				return this.#card(e, a.seat, null, a.kind);
			case 'palisade':
				return this.#lands(e, a.seat, [
					{
						key: `palisade:${a.at}`,
						was: was.palisades[a.at],
						anchor: cornerAt(a.at),
						drop: { piece: 'palisade', corner: a.at }
					}
				]);
			case 'raised':
			case 'promoted':
			case 'activated':
				return this.#lands(e, a.seat, [
					{
						key: `guard:${a.at}`,
						was: was.guards[a.at],
						anchor: cornerAt(a.at),
						...this.#guardDrop(a.at)
					}
				]);
			case 'removed':
				return this.#lands(e, a.seat, [
					{ key: `guard:${a.at}`, was: was.guards[a.at], anchor: cornerAt(a.at) }
				]);
			case 'moved': {
				const g = was.guards[a.from] ?? this.now.pub.ashfleet!.guards[a.to];
				return this.#crosses(
					e,
					a.seat,
					{ key: `guard:${a.from}`, was: was.guards[a.from], anchor: cornerAt(a.from) },
					{ key: `guard:${a.to}`, was: was.guards[a.to], anchor: cornerAt(a.to) },
					guardPiece(g?.rank ?? 1, true)
				);
			}
			case 'displaced':
				return this.#lands(e, a.owner, [
					{ key: `guard:${a.at}`, was: was.guards[a.at], anchor: cornerAt(a.at) }
				]);
			case 'metropolis': {
				const i = TRACKS.indexOf(a.track);
				return this.#lands(
					e,
					a.seat,
					[
						{
							key: `metro:${i}`,
							was: was.metropolises[i],
							anchor: cornerAt(a.at),
							drop: { piece: `metro-${a.track}`, corner: a.at }
						}
					],
					{ more: [{ at: 150 + FALL, kind: 'confetti', anchor: cornerAt(a.at) }] }
				);
			}
			case 'improved': {
				const { ms, fills } = IMPROVE;
				const { track, level, seat } = a;
				const key = `level:${seat}:${TRACKS.indexOf(track)}`;
				return this.#push({
					seat,
					...this.#say(e),
					hold: { [key]: level - 1 },
					parts: [
						{ at: 0, kind: 'board', ms, data: { kind: 'improve', seat, track, level, ms } },
						{ at: 150, kind: 'cue', cues: this.#cues(e) },
						{
							at: fills,
							kind: 'cue',
							cues: [
								{
									id: 'emberholm.goods',
									...this.#voice(seat),
									rate: 2 ** (CLIMB[Math.min(level + 1, CLIMB.length - 1)] / 12)
								}
							]
						},
						{ at: this.own ? fills : ms - 60, kind: 'reveal', keys: [key] }
					],
					ms
				});
			}
			case 'swapped':
				return this.#push({
					seat: null,
					...this.#say(e),
					focus: [hexAt(a.a), hexAt(a.b)],
					hold: Object.fromEntries([a.a, a.b].map((h) => [`hex:${h}`, this.#hexBefore(h)])),
					parts: [
						{ at: 250, kind: 'reveal', keys: [`hex:${a.a}`, `hex:${a.b}`] },
						{ at: 250, kind: 'cue', cues: this.#cues(e) }
					],
					ms: 1300
				});
			default: {
				// dropped, factor: the player's card says it
				const seat = this.#actor(e);
				return this.#push({
					seat,
					...this.#say(e),
					parts: [
						{ at: 0, kind: 'cue', cues: this.#cues(e) },
						{ at: 0, kind: 'stamp', anchor: matAt(seat), seat }
					],
					ms: this.own ? 500 : 1100
				});
			}
		}
	}

	#hexBefore = (h: number): HeldHex => ({
		terrain: this.was.pub.terrain[h],
		token: this.was.pub.tokens[h]
	});

	#tide(e: Extract<Event, { type: 'tide' }>) {
		const a = e.event;
		const was = this.was.pub.tidewild!;
		switch (a.type) {
			case 'ship':
				return this.#lands(e, a.seat, [
					{
						key: `ship:${a.at}`,
						was: was.ships[a.at],
						anchor: sideAt(a.at),
						drop: { piece: 'ship', side: a.at }
					}
				]);
			case 'moved':
				return this.#crosses(
					e,
					a.seat,
					{ key: `ship:${a.from}`, was: was.ships[a.from], anchor: sideAt(a.from) },
					{ key: `ship:${a.to}`, was: was.ships[a.to], anchor: sideAt(a.to) },
					'ship'
				);
			case 'corsair':
				return this.#walk(a.seat, 'corsair', was.corsair, a.hex, e);
			case 'picked':
				return this.#cards([e]);
			case 'revealed':
				return this.#lands(e, a.seat, [
					{ key: `hex:${a.hex}`, was: this.#hexBefore(a.hex), anchor: hexAt(a.hex) }
				]);
			case 'landfall':
				return this.#push({
					seat: a.seat,
					...this.#say(e),
					focus: [cornerAt(a.at)],
					parts: [
						{ at: 0, kind: 'cue', cues: this.#cues(e) },
						{ at: 100, kind: 'confetti', anchor: cornerAt(a.at) }
					],
					ms: 1700
				});
			default: {
				const at = 'hex' in a ? hexAt(a.hex) : matAt(a.seat);
				return this.#push({
					seat: a.seat,
					...this.#say(e),
					focus: [at],
					parts: [
						{ at: 0, kind: 'cue', cues: this.#cues(e) },
						{ at: 0, kind: 'stamp', anchor: at, seat: a.seat }
					],
					ms: 1200
				});
			}
		}
	}
}
