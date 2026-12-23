/**
 * What you are in the middle of at a Mainline table: which route or city you are building on, how
 * you pay, which tickets you keep. The engine's `legal` says what is allowed; this only gathers a
 * move and sends it.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/mainline.js';
import { buildable, claimable, marksFor, type Mode } from './marks.js';
import { waysFor, waysForStation, waysForTunnel, type Way } from './pay.js';

export interface MovesOptions {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	play: (a: Action) => void;
}

export class Moves {
	readonly #o: MovesOptions;
	mode = $state<Mode>('look');
	route = $state<number | null>(null);
	city = $state<number | null>(null);
	/** Which of `ways` pays. */
	way = $state(0);
	/** Tickets to keep, by card. */
	kept = $state<number[]>([]);

	constructor(o: MovesOptions) {
		this.#o = o;
	}

	readonly legal = $derived.by(() => this.#o.legal());
	readonly hand = $derived.by(() => this.#o.priv()?.hand ?? []);
	readonly marks = $derived.by(() => marksFor(this.legal, this.mode));
	readonly routes = $derived.by(() => claimable(this.legal));
	readonly cities = $derived.by(() => buildable(this.legal));
	readonly choosing = $derived.by(() => this.legal.some((a) => a.type === 'keepTickets'));
	readonly digging = $derived.by(() => this.legal.some((a) => a.type === 'leaveTunnel'));
	/** The fewest tickets to keep: what the smallest legal answer keeps. */
	readonly least = $derived.by(() =>
		Math.min(...this.legal.flatMap((a) => (a.type === 'keepTickets' ? [a.cards.length] : [])), 9)
	);

	readonly ways = $derived.by((): Way[] => {
		const pub = this.#o.pub();
		if (!pub) return [];
		if (this.digging) {
			const pays = this.legal.some((a) => a.type === 'payTunnel');
			return pays && pub.dig ? waysForTunnel(this.hand, pub.dig.colour, pub.dig.extra) : [];
		}
		if (this.route !== null)
			return this.routes.has(this.route) ? waysFor(this.hand, this.route) : [];
		if (this.city !== null)
			return this.cities.has(this.city) ? waysForStation(this.hand, pub.players[this.#o.me()]) : [];
		return [];
	});
	readonly paying = $derived.by((): Way | null => this.ways[this.way] ?? this.ways[0] ?? null);

	/** Your turn is still whole: take cards, build or draw tickets. */
	readonly open = $derived.by(() => {
		const pub = this.#o.pub();
		return this.legal.length > 0 && pub?.phase === 'turn' && !pub.drawn;
	});

	can = (type: Action['type']) => this.legal.some((a) => a.type === type);

	reset() {
		this.mode = 'look';
		this.route = this.city = null;
		this.way = 0;
		this.kept = [];
	}
	/** Tickets, Route or Station picked (or put back: cards again). */
	start(mode: Mode) {
		const same = this.mode === mode;
		this.reset();
		if (!same) this.mode = mode;
	}
	/** A tap on a route: pick it, put it back, or (not yours to build) just look at it. */
	tapRoute(route: number) {
		const same = this.route === route;
		this.city = null;
		this.way = 0;
		this.route = same ? null : route;
		if (!same && this.routes.has(route)) this.mode = 'route';
	}
	tapCity(city: number) {
		if (!this.cities.has(city)) return;
		const same = this.city === city;
		this.route = null;
		this.way = 0;
		this.city = same ? null : city;
		this.mode = 'station';
	}
	keep(card: number) {
		this.kept = this.kept.includes(card)
			? this.kept.filter((c) => c !== card)
			: [...this.kept, card];
	}

	take(slot: number) {
		if (this.marks.row.has(slot)) this.#o.play({ type: 'takeRow', slot });
	}
	send = (a: Action) => this.#o.play(a);
	/** Sends the way that is picked, for whatever is being paid. */
	pay() {
		const w = this.paying;
		if (!w) return;
		const { route, city } = this;
		if (this.digging) this.#o.play({ type: 'payTunnel', cards: w.cards });
		else if (route !== null) this.#o.play({ type: 'claim', route, cards: w.cards });
		else if (city !== null) this.#o.play({ type: 'build', city, cards: w.cards });
	}
	keepTickets() {
		this.#o.play({ type: 'keepTickets', cards: [...this.kept] });
	}
}
