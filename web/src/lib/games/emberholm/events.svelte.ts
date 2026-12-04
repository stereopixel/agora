/**
 * What just happened, made visible: as new events arrive (told apart by the view's `seq`), the
 * table plays them back as **beats**, one after another, so nobody is shown five things at once
 * and nobody has to read the log to follow the game:
 *
 * - `roll`: the dice tumble over the board and land on the roll (`RollOverlay`).
 * - `produce`: the hexes that paid show a chip per seat ("+2 lumber" in their colour), seat by
 *   seat from the roller; the goods fly to each player's mat, where pills say what arrived.
 * - `cards`: cards changing hands (bought, drawn, stolen, traded, discarded): who gave and who got
 *   what, face down where the table can't see it. Ashfleet's Shields fly the same way.
 * - `landing` (Ashfleet A6): the fleet lands, its strength against the island's, who stood guard,
 *   whether the island held and what that means (`LandingOverlay`). Who defended comes from the
 *   view before the landing (`Before`), since every guard is idle after it.
 * - `pillage`: a city lost to the fleet burns on its corner for a moment.
 *
 * All of it is decoration (`aria-hidden` where it's drawn): the log stays the record, the game
 * state updates at once, and nothing waits on a beat. `beats` is the pure part (tested);
 * `Happenings` plays them, catching up when they come faster than they can be shown.
 */
import type { Track } from '#lib/engine/ashfleet.js';
import { GOODS, type Counts, type Event, type PublicView } from '#lib/engine/emberholm.js';
import type { Cue } from '#lib/audio/cue.js';
import { BeatQueue, realClock, since, type Clock } from '../beats.js';
import { beatCues } from './sounds.js';

export { since };

/** A hex paying a seat: shown over the hex. */
export interface Yield {
	hex: number;
	seat: number;
	counts: Counts;
}
/** Some of one thing: a good (`n` may be negative: given away) or a card. */
export type Part =
	{ n: number; good: number } | { n: number; card: 'dev' | 'hidden' | 'shield' | Track };
/** What the table looked like before the newest events: what a landing needs to say who defended. */
export interface Before {
	/** Each seat's active guard strength (A6.2). */
	strength: number[];
	/** Each seat's cities the fleet could take (not metropolises). */
	cities: number[];
}
/** The part of `pub` a landing beat needs, or null outside Ashfleet. */
export function before(pub: PublicView): Before | null {
	const a = pub.ashfleet;
	if (!a) return null;
	const cities = Array<number>(pub.seats).fill(0);
	pub.buildings.forEach((b, c) => {
		if (b?.city && !a.metropolises.includes(c)) cities[b.owner]++;
	});
	return { strength: a.players.map((p) => p.strength), cities };
}
/** What a seat's hand did in a beat. */
export interface Move {
	seat: number;
	delta: number;
	parts: Part[];
}
export type Beat =
	| { kind: 'roll'; seat: number; dice: [number, number]; face: number | null }
	| {
			kind: 'produce';
			/** In the order they're shown (from the roller round the table). */
			yields: Yield[];
			moves: Move[];
			/** Your gains (and losses, negative) by good. */
			mine: Counts;
			/** Goods the bank ran out of. */
			short: number[];
			/** The roll that paid, when it came with the same news. */
			roll: { seat: number; total: number } | null;
	  }
	| {
			kind: 'landing';
			fleet: number;
			island: number;
			held: boolean;
			/** Every seat's guard strength when it landed (empty when not known: after a reload). */
			defenders: { seat: number; strength: number }[];
			/** Held: the strongest (a Shield for one, a progress card each when tied). */
			winners: number[];
			/** Lost: the weakest with a city to lose; each loses one. */
			losers: number[];
			outcome: 'shield' | 'draw' | 'pillage' | 'none';
			/** The Shield's taker, once the event says. */
			shield: number | null;
	  }
	| { kind: 'pillage'; seat: number; corner: number }
	| {
			kind: 'cards';
			moves: Move[];
			mine: Counts;
			/** Where the cards came from: a seat (a theft, a gift), else the bank. */
			from: number | null;
			/** The events it shows (their log lines say why the cards moved). */
			events: Event[];
			/**
			 * A theft you're part of: only the two of you know the card, so `Happenings` names it
			 * from your own hand before playing the beat (everyone else sees it face down).
			 */
			theft?: { thief: number; victim: number };
	  };

const sum = (c: Counts) => c.reduce((a, b) => a + b, 0);
const zero = () => Array<number>(GOODS.length).fill(0);
const goods = (c: Counts, sign = 1): Part[] =>
	c.flatMap((n, good) => (n ? [{ n: n * sign, good }] : []));

/** One `cards` beat, built seat by seat. */
function cards(me: number, from: number | null = null) {
	const moves = new Map<number, Move>();
	const mine = zero();
	const add = (seat: number, parts: Part[]) => {
		if (!parts.length) return;
		const m = moves.get(seat) ?? { seat, delta: 0, parts: [] };
		for (const p of parts) {
			m.delta += p.n;
			const same = m.parts.find((q) =>
				'good' in p ? 'good' in q && q.good === p.good : 'card' in q && q.card === p.card
			);
			if (same) same.n += p.n;
			else m.parts.push({ ...p });
			if (seat === me && 'good' in p) mine[p.good] += p.n;
		}
		moves.set(seat, m);
	};
	const beat = () =>
		({
			kind: 'cards',
			moves: [...moves.values()].filter((m) => m.parts.some((p) => p.n)),
			mine,
			from,
			events: []
		}) as Extract<Beat, { kind: 'cards' }>;
	return { add, beat };
}

/** A6.3/A6.4 from the strengths before the landing: who it's about. */
function landing(
	e: { fleet: number; island: number; held: boolean },
	was: Before | null
): Extract<Beat, { kind: 'landing' }> {
	const defenders = was ? was.strength.map((strength, seat) => ({ seat, strength })) : [];
	let winners: number[] = [];
	let losers: number[] = [];
	if (was && e.held) {
		const best = Math.max(0, ...was.strength);
		if (best > 0) winners = defenders.filter((d) => d.strength === best).map((d) => d.seat);
	} else if (was) {
		const exposed = defenders.filter((d) => was.cities[d.seat] > 0);
		const least = Math.min(...exposed.map((d) => d.strength));
		losers = exposed.filter((d) => d.strength === least).map((d) => d.seat);
	}
	const outcome = e.held
		? winners.length === 1
			? 'shield'
			: winners.length
				? 'draw'
				: 'none'
		: losers.length || !was
			? 'pillage'
			: 'none';
	return { kind: 'landing', ...e, defenders, winners, losers, outcome, shield: null };
}

/**
 * What `events` (the new ones, oldest first) show, for seat `me` at a table of `seats`; `was` is
 * the table before them (Ashfleet's landings need it).
 */
export function beats(
	events: Event[],
	me: number,
	seats: number,
	was: Before | null = null
): Beat[] {
	const out: Beat[] = [];
	let roller = 0;
	const lastRoll = () => out.findLast((b) => b.kind === 'roll');
	let rolled: { seat: number; total: number } | null = null;
	let at = 0;
	let i = 0;
	const push = (b: Beat) => {
		if (b.kind === 'cards') {
			if (!b.moves.length) return;
			b.events = events.slice(at, i + 1);
		}
		out.push(b);
	};
	for (; i < events.length; i++) {
		const e = events[i];
		at = i;
		switch (e.type) {
			case 'rolled':
				roller = e.seat;
				rolled = { seat: e.seat, total: e.dice[0] + e.dice[1] };
				out.push({ kind: 'roll', seat: e.seat, dice: e.dice, face: null });
				break;
			case 'produced': {
				const order = (s: number) => (s - roller + seats) % seats;
				const mine = zero();
				for (const [seat, c] of e.gains) if (seat === me) c.forEach((n, g) => (mine[g] += n));
				out.push({
					kind: 'produce',
					yields: e.from.toSorted((a, b) => order(a.seat) - order(b.seat)),
					moves: e.gains
						.map(([seat, c]) => ({ seat, delta: sum(c), parts: goods(c) }))
						.filter((m) => m.delta)
						.sort((a, b) => order(a.seat) - order(b.seat)),
					mine,
					short: [],
					roll: rolled
				});
				break;
			}
			case 'shortage': {
				const p = out.findLast((b) => b.kind === 'produce');
				if (p) p.short.push(e.resource);
				break;
			}
			case 'discarded': {
				// one 7's discards, everyone's, in one beat
				const c = cards(me);
				let j = i;
				for (; j < events.length; j++) {
					const d = events[j];
					if (d.type !== 'discarded') break;
					c.add(d.seat, goods(d.cards, -1));
				}
				i = j - 1;
				push(c.beat());
				break;
			}
			case 'took':
				if (e.got) {
					const c = cards(me, e.from);
					c.add(e.from, [{ n: -1, card: 'hidden' }]);
					c.add(e.seat, [{ n: 1, card: 'hidden' }]);
					const b = c.beat();
					if (me === e.seat || me === e.from) b.theft = { thief: e.seat, victim: e.from };
					push(b);
				}
				break;
			case 'bought': {
				const c = cards(me);
				c.add(e.seat, [{ n: 1, card: 'dev' }]);
				push(c.beat());
				break;
			}
			case 'harvest': {
				const c = cards(me);
				c.add(e.seat, goods(e.took));
				push(c.beat());
				break;
			}
			case 'cornered': {
				const c = cards(me);
				c.add(e.seat, [{ n: e.took, good: e.resource }]);
				push(c.beat());
				break;
			}
			case 'banked': {
				const c = cards(me);
				c.add(e.seat, [...goods(e.gave, -1), { n: 1, good: e.got }]);
				push(c.beat());
				break;
			}
			case 'traded': {
				const c = cards(me, e.from);
				c.add(e.from, [...goods(e.gave, -1), ...goods(e.got)]);
				c.add(e.to, [...goods(e.got, -1), ...goods(e.gave)]);
				push(c.beat());
				break;
			}
			case 'ash': {
				const a = e.event;
				if (a.type === 'event') {
					const r = lastRoll();
					if (r && r.kind === 'roll') r.face = a.face;
				} else if (a.type === 'attack') {
					out.push(landing(a, was));
				} else if (a.type === 'shield') {
					const l = out.findLast((b) => b.kind === 'landing');
					if (l && l.kind === 'landing') {
						l.shield = a.seat;
						l.outcome = 'shield';
						if (!l.winners.length) l.winners = [a.seat];
					}
					const c = cards(me);
					c.add(a.seat, [{ n: 1, card: 'shield' }]);
					push(c.beat());
				} else if (a.type === 'pillaged') {
					out.push({ kind: 'pillage', seat: a.seat, corner: a.at });
				} else if (a.type === 'drew') {
					const c = cards(me);
					c.add(a.seat, [{ n: 1, card: a.track }]);
					push(c.beat());
				} else if (a.type === 'gave') {
					const c = cards(me, a.from);
					c.add(a.from, goods(a.cards, -1));
					c.add(a.to, goods(a.cards));
					push(c.beat());
				} else if (a.type === 'took') {
					const c = cards(me);
					c.add(a.seat, goods(a.cards));
					push(c.beat());
				} else if (a.type === 'cistern') {
					const c = cards(me);
					c.add(a.seat, [{ n: 1, good: a.good }]);
					push(c.beat());
				}
				break;
			}
			case 'tide':
				if (e.event.type === 'picked') {
					const c = cards(me);
					c.add(e.event.seat, goods(e.event.took));
					push(c.beat());
				}
				break;
		}
	}
	return out;
}

/** How long each beat stays on screen, in ms (halved while catching up). */
export const TIMING = {
	/** The dice tumble this long, then land. */
	tumble: 1000,
	/** …and the roll stays this long in all. */
	roll: 1900,
	/** A production: the seats come in `step` apart, then it all holds. */
	produce: 7000,
	step: 500,
	cards: 4000,
	/** A good or a card in the air. */
	flight: 1400,
	/** The fleet's landing: the numbers, then who, then the result. */
	landing: 5600,
	/** A city burning on its corner. */
	pillage: 2800,
	/** A theft of yours waits this long at most for your hand to show which card it was. */
	secret: 2500,
	/** A gap between beats. */
	gap: 150
} as const;
/** Something flying across the table: from a hex, a seat's mat or the bank, to a seat's mat. */
export interface Flight {
	id: number;
	from: { hex: number } | { seat: number } | 'bank';
	to: number;
	part: Part;
	delay: number;
}
/** A seat's hand just changed (shown on their mat), held `hold` ms. */
export interface Gain {
	id: number;
	delta: number;
	parts: Part[];
	delay: number;
	hold: number;
}

/** Who keeps a record of the beats: told each as it plays (or is skipped), and of a new start. */
export interface Keeper {
	beat: (beat: Beat) => void;
	reset: () => void;
}

/**
 * Plays what happened, one beat at a time: feed it every new view; the first one only sets where
 * "new" starts (a reload doesn't replay the game).
 */
export class Happenings {
	/** The roll now playing; `landed` once the dice show the roll. */
	rolling = $state<{ id: number; beat: Extract<Beat, { kind: 'roll' }>; landed: boolean } | null>(
		null
	);
	/** Chips over hexes, each with an id to key its animation and a delay to stagger it. */
	yields = $state<(Yield & { id: number; delay: number; hold: number })[]>([]);
	/** The hexes of the production now playing (they glow harder). */
	paying = $state<number[]>([]);
	/** Goods the bank ran out of in the production now playing. */
	short = $state<number[]>([]);
	/** What each seat's hand just did, by seat. */
	gains = $state<Record<number, Gain>>({});
	/** Your latest change by good (gains and losses), shown on your tiles. */
	mine = $state<{ id: number; counts: Counts; delay: number; hold: number } | null>(null);
	flights = $state<Flight[]>([]);
	/** The fleet's landing now playing (Ashfleet). */
	landing = $state<{ id: number; beat: Extract<Beat, { kind: 'landing' }> } | null>(null);
	/** Cities burning on their corners (a pillage). */
	burning = $state<{ id: number; seat: number; corner: number }[]>([]);
	/** One line about you for screen readers ("You got 2 lumber."). */
	said = $state('');

	#id = 0;
	readonly #q: BeatQueue<Beat>;
	#me = 0;
	/** The table before the newest events (who stood guard when the fleet lands). */
	#was: Before | null = null;
	/** Your hand when it was last fully known, and your public changes since (by good). */
	#known: Counts | null = null;
	#since: Counts = zero();
	/** A theft of yours waiting to be named, from your hand as it was before it. */
	#pending: { beat: Beat; before: Counts } | null = null;
	/** Plays the sounds of a beat as it starts (`sounds.ts`); null: silent. */
	readonly #onCues: ((cues: Cue[]) => void) | null;
	#seats = 0;
	readonly #keep: Keeper | null;

	constructor(
		clock: Clock = realClock,
		onCues: ((cues: Cue[]) => void) | null = null,
		keep: Keeper | null = null
	) {
		this.#onCues = onCues;
		this.#keep = keep;
		this.#q = new BeatQueue<Beat>({
			clock,
			gap: TIMING.gap,
			play: (beat, speed) => this.#play(beat, speed),
			skipped: (beats) => beats.forEach((b) => this.#keep?.beat(b)),
			// your theft: wait (a little) for your hand to show the card
			gate: (beat) =>
				beat === this.#pending?.beat
					? {
							ms: TIMING.secret,
							expire: () => {
								this.#pending = null;
								this.#known = null;
							}
						}
					: null
		});
	}

	/**
	 * `hand`: your counts by good when every card in your hand is known (null while one is still
	 * being shown to you): it names the card in a theft you're part of, for you alone.
	 */
	feed(pub: PublicView | null, me: number, hand: Counts | null = null) {
		if (!pub) return;
		const { reset, fresh } = this.#q.take(pub);
		const was = this.#was;
		this.#was = before(pub);
		if (reset) {
			this.#keep?.reset();
			this.#known = hand;
			this.#since = zero();
			return;
		}
		this.#me = me;
		this.#seats = pub.seats;
		const add = beats(fresh, me, pub.seats, was);
		for (const b of add)
			if (b.kind === 'cards' || b.kind === 'produce')
				for (const m of b.moves)
					if (m.seat === me) for (const p of m.parts) if ('good' in p) this.#since[p.good] += p.n;
		const thefts = add.filter((b) => b.kind === 'cards' && b.theft);
		if (thefts.length) {
			// more than one at once (or a hand we never saw): they stay face down
			this.#pending =
				thefts.length === 1 && !this.#pending && this.#known
					? { beat: thefts[0], before: this.#known }
					: null;
			if (!this.#pending) this.#known = null;
		}
		if (hand) {
			if (this.#pending) this.#name(hand);
			else {
				this.#known = [...hand];
				this.#since = zero();
			}
		}
		this.#q.push(add);
	}

	/** Names the card in the pending theft from how your hand changed, if that says it plainly. */
	#name(hand: Counts) {
		const { beat, before } = this.#pending!;
		this.#pending = null;
		const diff = hand.map((n, g) => n - before[g] - this.#since[g]);
		this.#known = [...hand];
		this.#since = zero();
		if (beat.kind !== 'cards' || !beat.theft) return;
		const sign = beat.theft.thief === this.#me ? 1 : -1;
		const good = diff.findIndex((n) => n === sign);
		if (good >= 0 && diff.every((n, g) => n === 0 || g === good)) {
			for (const m of beat.moves)
				m.parts = m.parts.map((p) => ('card' in p && p.card === 'hidden' ? { n: p.n, good } : p));
			beat.mine[good] += sign;
		}
		this.#q.release();
	}

	/** Beats still waiting to be played (tests). */
	get waiting() {
		return this.#q.waiting;
	}

	/** Stops everything (the table is going away). */
	stop() {
		this.#q.stop();
		this.#pending = null;
	}

	#after(ms: number, f: () => void) {
		return this.#q.after(ms, f);
	}

	/** Shows one beat; returns how long it takes. */
	#play(beat: Beat, speed: number): number {
		const id = ++this.#id;
		const t = (ms: number) => Math.round(ms * speed);
		this.#onCues?.(beatCues(beat, this.#me, this.#seats));
		this.#keep?.beat(beat);
		if (beat.kind === 'roll') {
			this.rolling = { id, beat, landed: false };
			this.#after(t(TIMING.tumble), () => {
				if (this.rolling?.id === id) this.rolling = { ...this.rolling, landed: true };
			});
			this.#after(t(TIMING.roll), () => this.rolling?.id === id && (this.rolling = null));
			return t(TIMING.roll);
		}
		if (beat.kind === 'landing') {
			this.landing = { id, beat };
			this.#after(t(TIMING.landing), () => this.landing?.id === id && (this.landing = null));
			const me = this.#me;
			this.said = beat.held
				? beat.shield === me
					? 'The island held: you take a Shield.'
					: 'The island held.'
				: beat.losers.includes(me)
					? 'The fleet won: you lose a city.'
					: 'The fleet won.';
			return t(TIMING.landing);
		}
		if (beat.kind === 'pillage') {
			const hold = t(TIMING.pillage);
			const burn = { id, seat: beat.seat, corner: beat.corner };
			this.burning = [...this.burning, burn];
			this.#after(hold, () => (this.burning = this.burning.filter((b) => b.id !== id)));
			return hold;
		}
		const hold = beat.kind === 'produce' ? t(TIMING.produce) : t(TIMING.cards);
		const step = t(TIMING.step);
		// production: seat by seat, from the roller
		const order = beat.moves.map((m) => m.seat);
		const delayOf = (seat: number) => Math.max(0, order.indexOf(seat)) * step;
		if (beat.kind === 'produce') {
			const add = beat.yields.map((y, i) => ({
				...y,
				id: id * 100 + i,
				delay: delayOf(y.seat),
				hold: hold - delayOf(y.seat)
			}));
			this.yields = add;
			this.paying = [...new Set(beat.yields.map((y) => y.hex))];
			this.short = beat.short;
			this.#after(hold, () => {
				if (this.yields[0]?.id === add[0]?.id) {
					this.yields = [];
					this.paying = [];
					this.short = [];
				}
			});
		}
		const flights: Flight[] = [];
		let f = 0;
		for (const m of beat.moves) {
			const delay = beat.kind === 'produce' ? delayOf(m.seat) + t(500) : 0;
			this.gains = {
				...this.gains,
				[m.seat]: {
					id,
					delta: m.delta,
					parts: m.parts,
					delay: beat.kind === 'produce' ? delay + t(500) : 0,
					hold: hold - (beat.kind === 'produce' ? delay : 0)
				}
			};
			this.#after(hold, () => {
				if (this.gains[m.seat]?.id === id) {
					const { [m.seat]: _, ...rest } = this.gains;
					this.gains = rest;
				}
			});
			for (const part of m.parts) {
				if (part.n <= 0) continue;
				if (beat.kind === 'produce') {
					for (const y of beat.yields)
						if (y.seat === m.seat && 'good' in part && y.counts[part.good])
							flights.push({
								id: id * 100 + f++,
								from: { hex: y.hex },
								to: m.seat,
								part: { n: y.counts[part.good], good: part.good },
								delay
							});
				} else {
					flights.push({
						id: id * 100 + f++,
						from: beat.from !== null && beat.from !== m.seat ? { seat: beat.from } : 'bank',
						to: m.seat,
						part,
						delay: 0
					});
				}
			}
		}
		if (flights.length) {
			this.flights = [...this.flights, ...flights];
			const ids = new Set(flights.map((x) => x.id));
			this.#after(hold, () => (this.flights = this.flights.filter((x) => !ids.has(x.id))));
		}
		if (beat.mine.some((n) => n !== 0)) {
			const delay = beat.kind === 'produce' ? delayOf(this.#me) + t(900) : 0;
			this.mine = { id, counts: beat.mine, delay, hold: hold - delay };
			this.#after(hold, () => this.mine?.id === id && (this.mine = null));
		}
		if (beat.kind === 'produce') {
			const got = beat.mine.flatMap((n, g) => (n ? [`${n} ${GOODS[g]}`] : []));
			this.said = got.length ? `You got ${got.join(', ')}.` : '';
		}
		return hold;
	}
}
