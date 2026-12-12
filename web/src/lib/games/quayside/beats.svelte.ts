/**
 * What just happened at a Quayside table, as beats (`games/beats.ts`): when a year ends and
 * businesses pay (`pub.history` grows), each earning business lights up on the map with its exact
 * payout rising from its lots (Marchwall style), followed by a brisk wave for single shops.
 *
 * Decoration only: the Talk & log panel's income table is the record, and the player can skip the
 * count at any time. The first view only sets where "new" starts (a reload doesn't replay).
 */
import { BeatQueue, realClock, type Clock } from '../beats.js';
import { TRADES, type Offer, type PublicView } from '#lib/engine/quayside.js';

export interface BusinessBeat {
	kind: 'business';
	/** The year that paid, 0-based. */
	year: number;
	owner: number;
	trade: number;
	lots: number[];
	income: number;
	full: number;
	/** True when this is the final year's count before Results. */
	final: boolean;
}

export interface SinglesBeat {
	kind: 'singles';
	/** The year that paid, 0-based. */
	year: number;
	owner: number;
	items: { lot: number; income: number }[];
	total: number;
	/** True when this is the final year's count before Results. */
	final: boolean;
}

export type Beat = BusinessBeat | SinglesBeat;

/** How long a coin, tile or lot is in the air, in ms. */
export const FLIGHT_MS = 1100;
/** Brief lead before the coin leaves the business for the owner's panel. */
export const COIN_LEAD = 180;

/** How long a beat stays on the board: unhurried so every payout is easy to read (skippable anytime). */
export function hold(beat: Beat, batchSize = 1): number {
	const brisk = batchSize > 6;
	if (beat.kind === 'business') return brisk ? 1650 : 2100;
	return brisk ? 1400 : 1750;
}

/**
 * The beats between two views: when a year's income was added, one beat per multi-lot paying
 * business (ordered by seat, highest-paying first) and one brisk wave per seat for single shops.
 * No beats for the first view (`was` null) or when the game went back.
 */
export function beats(
	was: Pick<PublicView, 'history'> | null,
	pub: Pick<PublicView, 'history' | 'businesses' | 'seats'> & {
		phase?: PublicView['phase'];
		years?: number;
	}
): Beat[] {
	if (!was || pub.history.length <= was.history.length) return [];
	const year = pub.history.length - 1;
	const final = pub.phase === 'finished' || (pub.years !== undefined && year >= pub.years - 1);
	const out: Beat[] = [];

	for (let seat = 0; seat < pub.seats; seat++) {
		const own = pub.businesses.filter((b) => b.owner === seat && b.income > 0);
		const multi = own.filter((b) => b.lots.length > 1).sort((a, b) => b.income - a.income);
		for (const b of multi) {
			out.push({
				kind: 'business',
				year,
				owner: seat,
				trade: b.trade,
				lots: b.lots,
				income: b.income,
				full: TRADES[b.trade].full,
				final
			});
		}
		const singles = own.filter((b) => b.lots.length === 1);
		if (singles.length) {
			out.push({
				kind: 'singles',
				year,
				owner: seat,
				items: singles.map((s) => ({ lot: s.lots[0], income: s.income })),
				total: singles.reduce((sum, s) => sum + s.income, 0),
				final
			});
		}
	}
	return out;
}

/**
 * Something flying across the table: a coin, a tile or a lot from `from` (a seat's mat, or a lot
 * on the board) to a seat's mat. Decoration, never waited on; the points are tracked live on screen
 * (`Flights`).
 */
export interface Fly {
	id: number;
	kind: 'coin' | 'tile' | 'lot';
	/** The seat it leaves (its mat), unless it leaves a lot on the board. */
	from: { seat: number } | { lot: number };
	/** The seat whose mat it lands on. */
	to: number;
	/** The seat whose colour it carries. */
	color: number;
	/** Ms before it sets off. */
	delay: number;
}
export type FlyPlan = Omit<Fly, 'id'>;

/** Most coins a single-shop wave sends at once, so a big town stays readable. */
const MAX_WAVE_COINS = 3;

/** Coin(s) leaving a scoring business (or single-shop wave) for its owner's panel. */
export function beatFlights(beat: Beat): FlyPlan[] {
	if (beat.kind === 'business') {
		return [
			{
				kind: 'coin',
				from: { lot: beat.lots[0] },
				to: beat.owner,
				color: beat.owner,
				delay: COIN_LEAD
			}
		];
	}
	return beat.items.slice(0, MAX_WAVE_COINS).map((item, k) => ({
		kind: 'coin',
		from: { lot: item.lot },
		to: beat.owner,
		color: beat.owner,
		delay: COIN_LEAD + k * 110
	}));
}

/** What a deal struck moves between the two mats: each side's money, tiles and lots. */
export function dealFlights(offer: Offer): FlyPlan[] {
	if (offer.to === null) return [];
	const side = (from: number, to: number, b: Offer['give'], at: number): FlyPlan[] => [
		...(b.money > 0
			? [{ kind: 'coin' as const, from: { seat: from }, to, color: from, delay: at }]
			: []),
		...b.tiles.slice(0, 2).map((_, k) => ({
			kind: 'tile' as const,
			from: { seat: from },
			to,
			color: from,
			delay: at + 60 + k * 90
		})),
		...b.lots.slice(0, 2).map((lot, k) => ({
			kind: 'lot' as const,
			from: { lot },
			to,
			color: from,
			delay: at + 60 + k * 90
		}))
	];
	return [
		...side(offer.from, offer.to, offer.give, 0),
		...side(offer.to, offer.from, offer.take, 120)
	];
}

export class YearBeats {
	/** The scoring beat now playing on the board. */
	now = $state.raw<{ id: number; beat: Beat } | null>(null);
	/** Coins, tiles and lots flying right now. */
	flights = $state<Fly[]>([]);
	/** Remaining beats in the current year-end count (so `counting` stays true across gaps). */
	#remaining = $state(0);
	#batchSize = 1;
	#id = 0;
	#was: Pick<PublicView, 'history' | 'deals'> | null = null;
	#timers = new Set<ReturnType<typeof setTimeout>>();
	readonly #q: BeatQueue<Beat>;

	/** `onBeat` runs as each beat starts, so its sound and pixel FX line up with the board float. */
	constructor(clock: Clock = realClock, onBeat: (beat: Beat) => void = () => {}) {
		this.#q = new BeatQueue<Beat>({
			clock,
			gap: 140,
			paced: (b) => b.final,
			skipped: (missed) => {
				this.#remaining = Math.max(0, this.#remaining - missed.length);
			},
			play: (beat, speed) => {
				const mine = ++this.#id;
				this.now = { id: mine, beat };
				onBeat(beat);
				this.#fly(beatFlights(beat));
				const ms = hold(beat, this.#batchSize) * speed;
				this.#q.after(ms, () => {
					if (this.now?.id === mine) this.now = null;
					this.#remaining = Math.max(0, this.#remaining - 1);
				});
				return ms;
			}
		});
	}

	get counting(): boolean {
		return this.#remaining > 0 || this.now !== null;
	}

	/** Sends `plans` off, and drops them from the list once they have landed. */
	#fly(plans: FlyPlan[]) {
		if (!plans.length) return;
		const mine = plans.map((p) => ({ ...p, id: ++this.#id }));
		this.flights = [...this.flights, ...mine];
		const gone = new Set(mine.map((f) => f.id));
		const t = setTimeout(
			() => {
				this.#timers.delete(t);
				this.flights = this.flights.filter((f) => !gone.has(f.id));
			},
			Math.max(...mine.map((f) => f.delay)) + FLIGHT_MS + 300
		);
		this.#timers.add(t);
	}

	/** Each new view. */
	feed(pub: PublicView) {
		if (this.#was && pub.history.length < this.#was.history.length) {
			this.skip();
			this.#was = { history: pub.history, deals: pub.deals };
			return;
		}
		const next = beats(this.#was, pub);
		if (next.length) {
			this.#batchSize = next.length;
			this.#remaining += next.length;
			this.#q.push(next);
		}
		// a deal struck between the last view and this one (none for the first view)
		if (this.#was && pub.deals.length > this.#was.deals.length)
			this.#fly(dealFlights(pub.deals[pub.deals.length - 1].offer));
		this.#was = { history: pub.history, deals: pub.deals };
	}

	/** Skip the remaining scoring beats (e.g. jump straight to next year or Results). */
	skip() {
		this.#q.stop();
		this.now = null;
		this.#remaining = 0;
	}

	stop() {
		this.skip();
		for (const t of this.#timers) clearTimeout(t);
		this.#timers.clear();
		this.flights = [];
	}
}
