/**
 * What just happened at a Quayside table, as beats (`games/beats.ts`): the year's income, shown
 * over the board when a year ends. Quayside's view has no event list, so the beats come from the
 * view changing: `pub.history` gains a row each time businesses pay.
 *
 * Decoration only: the Talk & log panel's income table is the record, and nothing waits on a beat.
 * The first view only sets where "new" starts (a reload doesn't replay the game).
 */
import { BeatQueue, realClock, type Clock } from '../beats.js';
import { TRADES, type Offer, type PublicView } from '#lib/engine/quayside.js';

export interface Payout {
	kind: 'payout';
	/** The year that paid, 0-based. */
	year: number;
	/** What each seat was paid. */
	paid: number[];
	/** Each seat's biggest business ("Bakery 3/4"), or null with none bigger than one shop. */
	best: (string | null)[];
}
export type Beat = Payout;

/** How long the income card stays, in ms. */
export const PAYOUT_MS = 7000;
/** How long a coin, tile or lot is in the air, in ms. */
export const FLIGHT_MS = 1400;

/** Each seat's highest-paying business of more than one shop, named with its size. */
function bestOf(pub: Pick<PublicView, 'businesses' | 'seats'>): (string | null)[] {
	return Array.from({ length: pub.seats }, (_, s) => {
		const own = pub.businesses
			.filter((b) => b.owner === s && b.lots.length > 1)
			.sort((a, b) => b.income - a.income);
		const b = own[0];
		return b ? `${TRADES[b.trade].name} ${b.lots.length}/${TRADES[b.trade].full}` : null;
	});
}

/**
 * The beats between two views: a payout when a year's income was added. Several years at once
 * (a long catch-up) show only the newest. No beats for the first view (`was` null) or when the
 * game went back.
 */
export function beats(
	was: Pick<PublicView, 'history'> | null,
	pub: Pick<PublicView, 'history' | 'businesses' | 'seats'>
): Beat[] {
	if (!was || pub.history.length <= was.history.length) return [];
	const year = pub.history.length - 1;
	return [{ kind: 'payout', year, paid: pub.history[year], best: bestOf(pub) }];
}

/**
 * Something flying across the table: a coin, a tile or a lot from `from` (a seat's mat, or a lot
 * on the board) to a seat's mat. Decoration, never waited on; the points are found on screen
 * when it sets off (`Flights`). Amounts are never shown, only that it moved.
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

/** Most coins one seat's income sends, so a big town stays readable. */
const MAX_COINS = 3;
/** The income card needs a moment to show before coins leave the town. */
export const COIN_LEAD = 450;

/** A coin from each business that paid (its first lot) to its owner's mat. */
export function incomeFlights(
	paid: readonly number[],
	businesses: PublicView['businesses']
): FlyPlan[] {
	const out: FlyPlan[] = [];
	paid.forEach((amount, seat) => {
		if (amount <= 0) return;
		businesses
			.filter((b) => b.owner === seat && b.income > 0)
			.sort((a, b) => b.income - a.income)
			.slice(0, MAX_COINS)
			.forEach((b, k) =>
				out.push({
					kind: 'coin',
					from: { lot: b.lots[0] },
					to: seat,
					color: seat,
					delay: COIN_LEAD + seat * 70 + k * 150
				})
			);
	});
	return out;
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
	/** The payout now showing. */
	payout = $state<{ id: number; beat: Payout } | null>(null);
	/** Coins, tiles and lots flying right now. */
	flights = $state<Fly[]>([]);
	#id = 0;
	#businesses: PublicView['businesses'] = [];
	#was: Pick<PublicView, 'history' | 'deals'> | null = null;
	#timers = new Set<ReturnType<typeof setTimeout>>();
	readonly #q: BeatQueue<Beat>;

	/** `onBeat` runs as each beat starts, so its sound lines up with the card. */
	constructor(clock: Clock = realClock, onBeat: (beat: Beat) => void = () => {}) {
		this.#q = new BeatQueue<Beat>({
			clock,
			gap: 150,
			play: (beat, speed) => {
				this.payout = { id: ++this.#id, beat };
				onBeat(beat);
				this.#fly(incomeFlights(beat.paid, this.#businesses));
				const ms = PAYOUT_MS * speed;
				this.#q.after(ms, () => {
					if (this.payout?.beat === beat) this.payout = null;
				});
				return ms;
			}
		});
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
		this.#businesses = pub.businesses;
		this.#q.push(beats(this.#was, pub));
		// a deal struck between the last view and this one (none for the first view)
		if (this.#was && pub.deals.length > this.#was.deals.length)
			this.#fly(dealFlights(pub.deals[pub.deals.length - 1].offer));
		this.#was = { history: pub.history, deals: pub.deals };
	}

	stop() {
		this.#q.stop();
		this.payout = null;
		for (const t of this.#timers) clearTimeout(t);
		this.#timers.clear();
		this.flights = [];
	}
}
