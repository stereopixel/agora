/** Quayside views and actions as the engine serializes them (crates/games/quayside). */
import mapData from '#lib/games/quayside/map.json';
import rules from '#lib/games/quayside/rules.json';
import type { Place } from './index.js';
import type { Taker } from './trade.js';
export type { Taker };

export type { Place };

export interface LotState {
	owner: number | null;
	/** Trade index, once built. */
	shop: number | null;
}

export interface Bundle {
	/** 0-based lot indices. */
	lots: number[];
	/** Tile card slots. */
	tiles: number[];
	money: number;
	/** Only in what an offer to anyone asks for: one tile of each of these trades. */
	trades: number[];
}

export interface Offer {
	id: number;
	from: number;
	/** `null`: anyone may take it, and `from` chooses among the takers. */
	to: number | null;
	/** What `from` gives. */
	give: Bundle;
	/** What `from` wants from `to` (from anyone: only money and `trades`). */
	take: Bundle;
	takers: Taker[];
	/** For an offer to anyone: who declined it. */
	declined: number[];
}

/**
 * One tile from `hand` for each trade in `trades` (a multiset), or null if it lacks one.
 * `hand` is the seat's tiles with their trades.
 */
export function pickTiles(
	hand: { card: number; trade: number | null }[],
	trades: number[]
): number[] | null {
	const out: number[] = [];
	for (const t of trades) {
		const c = hand.find((x) => x.trade === t && !out.includes(x.card));
		if (!c) return null;
		out.push(c.card);
	}
	return out;
}

export interface Business {
	owner: number;
	trade: number;
	lots: number[];
	income: number;
}

export interface TileCard {
	card: number;
	trade: number | null;
}

export type Phase = 'dealing' | 'keeping' | 'drawing' | 'trading' | 'building' | 'finished';

export interface PublicView {
	phase: Phase;
	seats: number;
	/** 0-based. */
	year: number;
	years: number;
	deal: number;
	keep: number;
	kept: boolean[];
	lots: LotState[];
	tiles: TileCard[][];
	/** Everyone's, but the table only shows your own (R9.1). */
	money: number[];
	/** What each seat would earn if the year ended now. */
	income: number[];
	businesses: Business[];
	shops: number[];
	done: boolean[];
	offers: Offer[];
	offersLeft: number[];
	/** [card, trade] for every tile shown so far, wherever it is now. */
	tileTrades: [number, number][];
	saysLeft: number[];
	chat: { year: number; seat: number; text: string }[];
	deals: { year: number; offer: Offer }[];
	history: number[][];
	deedsLeft: number;
	tilesLeft: number;
	outcome: Place[] | null;
}

export interface PrivateView {
	seat: number;
	/** Deeds dealt this year and not kept yet; `lot` is 0-based. */
	deeds: { card: number; lot: number | null }[];
}

/** One shop in a sealed build: a tile from hand on an empty lot you own. */
export interface Shop {
	lot: number;
	tile: number;
}

export type Action =
	| { type: 'keep'; deeds: number[] }
	| { type: 'offer'; to: number | null; give: Bundle; take: Bundle }
	| { type: 'accept'; id: number; tiles: number[] }
	| { type: 'decline'; id: number }
	| { type: 'choose'; id: number; seat: number }
	| { type: 'withdraw'; id: number }
	| { type: 'say'; text: string }
	| { type: 'build'; shops: Shop[] }
	| { type: 'done' };

export interface Trade {
	id: number;
	name: string;
	/** Shops in a complete business. */
	full: number;
}

/** R1.4, in the engine's order. */
export const TRADES: Trade[] = [
	'Chandler',
	'Sailmaker',
	'Lanterns',
	'Fishmonger',
	'Bakery',
	'Cooper',
	'Ropewalk',
	'Smokehouse',
	'Tavern',
	'Shipyard',
	'Warehouse',
	'Brewery'
].map((name, id) => ({ id, name, full: 3 + Math.floor(id / 3) }));

// The engine's tables (`rules.rs`), generated: `UPDATE_RULES=1 cargo test -p game_quayside`.
export const YEARS = rules.years;

/** R3.1: deeds each player is dealt and keeps in `year` (0-based). */
export function deedCounts(players: number, year: number): [dealt: number, kept: number] {
	const p = String(Math.min(5, Math.max(3, players))) as keyof typeof rules.deeds;
	return rules.deeds[p][year] as [number, number];
}

/** R4.2: tiles each player draws in `year`: the dealt count in the first year, the kept after. */
export function tilesDrawn(players: number, year: number): number {
	const [dealt, kept] = deedCounts(players, year);
	return year === 0 ? dealt : kept;
}

/** R7.2 */
export function businessIncome(size: number, full: number): number {
	const { incomplete, complete } = rules.income;
	return size === full ? complete[full] : (incomplete[size] ?? 0);
}

export interface MapLot {
	index: number;
	quarter: number;
	x: number;
	y: number;
}

export interface MapQuarter {
	name: string;
	x: number;
	y: number;
	w: number;
	h: number;
	/** Non-lot cells: [x, y, landmark ('' for open ground)]. */
	features: [number, number, string][];
}

export interface TownMap {
	width: number;
	height: number;
	/** Quarter indices row by row, top to bottom. */
	rows: number[][];
	quarters: MapQuarter[];
	lots: MapLot[];
	neighbours: number[][];
}

/** The town, generated from `crates/games/quayside/src/map.rs`. */
export const MAP = mapData as TownMap;

/** "52,000" (marks). */
export function marks(n: number): string {
	return n.toLocaleString('en-US');
}

/** "52k" for tight spots. */
export function marksShort(n: number): string {
	return n % 1000 === 0 ? `${n / 1000}k` : marks(n);
}
