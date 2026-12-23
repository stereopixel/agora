/** Emberholm views and actions as the engine serializes them (crates/games/emberholm). */
import standardMap from '#lib/games/emberholm/maps/standard.json';
import largeMap from '#lib/games/emberholm/maps/large.json';
import newShoresStandardMap from '#lib/games/emberholm/maps/newShores-standard.json';
import newShoresLargeMap from '#lib/games/emberholm/maps/newShores-large.json';
import archipelagoStandardMap from '#lib/games/emberholm/maps/archipelago-standard.json';
import archipelagoLargeMap from '#lib/games/emberholm/maps/archipelago-large.json';
import fogboundStandardMap from '#lib/games/emberholm/maps/fogbound-standard.json';
import fogboundLargeMap from '#lib/games/emberholm/maps/fogbound-large.json';
import ashenDivideStandardMap from '#lib/games/emberholm/maps/ashenDivide-standard.json';
import ashenDivideLargeMap from '#lib/games/emberholm/maps/ashenDivide-large.json';
import rules from '#lib/games/emberholm/rules.json';
import type { Place } from './index.js';
import type { AshAction, AshEvent, AshPrivate, AshView } from './ashfleet.js';
import type { TideAction, TideEvent, TidePrivate, TideView } from './tidewild.js';
import type { Taker } from './trade.js';
export type { Taker };

export type { Place };

/**
 * Card counts by good: lumber, brick, wool, grain, ore, then (Ashfleet) paper, cloth
 * and coin. Always all eight.
 */
export type Counts = number[];

export type Terrain =
	| 'forest'
	| 'hills'
	| 'pasture'
	| 'fields'
	| 'mountain'
	| 'desert'
	/** Tidewild (T1.1): open water, veins that yield any resource, and mist not yet seen. */
	| 'sea'
	| 'vein'
	| 'mist';
export type Dev = 'knight' | 'trailblazers' | 'harvest' | 'corner' | 'relic';
export type Piece = 'road' | 'settlement' | 'city';

export interface Building {
	owner: number;
	city: boolean;
}

export interface Offer {
	id: number;
	from: number;
	/** `null`: anyone may take it, and `from` chooses among the takers. */
	to: number | null;
	/** Card slots `from` gives (shown when the offer was made). */
	give: number[];
	gives: Counts;
	want: Counts;
	/** For an offer to anyone: who'd take it, with the card slots they'd give (shown). */
	takers: Taker[];
	/** For an offer to anyone: who declined it. */
	declined: number[];
}

/** R4.1: what one hex paid one seat on a roll. */
export interface Share {
	hex: number;
	seat: number;
	counts: Counts;
}

export type Event =
	| { type: 'rolled'; seat: number; dice: [number, number] }
	| { type: 'produced'; gains: [number, Counts][]; from: Share[] }
	| { type: 'shortage'; resource: number }
	| { type: 'discarded'; seat: number; cards: Counts }
	| { type: 'robber'; seat: number; hex: number }
	| { type: 'took'; seat: number; from: number; got: boolean }
	| { type: 'built'; seat: number; piece: Piece; at: number }
	| { type: 'bought'; seat: number }
	| { type: 'played'; seat: number; dev: Dev }
	| { type: 'harvest'; seat: number; took: Counts }
	| { type: 'cornered'; seat: number; resource: number; took: number }
	| { type: 'banked'; seat: number; gave: Counts; got: number }
	| { type: 'traded'; from: number; to: number; gave: Counts; got: Counts }
	| { type: 'bonus'; bonus: 'road' | 'watch'; seat: number | null }
	| { type: 'won'; seat: number; relics: number }
	| { type: 'ash'; event: AshEvent }
	| { type: 'tide'; event: TideEvent };

export interface SeatView {
	points: number;
	cards: number;
	/** Of those, what everyone knows. */
	known: Counts;
	devs: number;
	knights: number;
	played: Dev[];
	settlements: number;
	cities: number;
	roads: number;
	roadLen: number;
	/** Bank rate per resource (R5.4). */
	ratios: Counts;
	/** Still to discard on a 7. */
	discard: number;
}

export type Phase =
	| 'laying'
	| 'opening'
	| 'roll'
	| 'discard'
	| 'robber'
	| 'roads'
	| 'main'
	| 'over'
	/** Ashfleet: the table waits on some players' answers (A7). */
	| 'answer'
	/** Tidewild: the table waits on picks from ember veins (T4.2). */
	| 'pick';

/** One of Emberholm's expansions (`GAMES.emberholm.expansions`, the engine's modules). */
export type EmberExpansion = 'ashfleet' | 'tidewild';

/** R1.1: the edition, picked by table size: 3–4 players `standard`, 5–6 `large`. */
export type Island = 'standard' | 'large';

export interface PublicView {
	phase: Phase;
	/** The expansions this game plays, in module order (none: the base game). */
	expansions: EmberExpansion[];
	seats: number;
	current: number;
	first: number;
	island: Island;
	/** R3.3: on a second turn (large island), the seat whose turn it follows; else null. */
	lead: number | null;
	turn: number;
	openingStep: number | null;
	terrain: Terrain[];
	tokens: (number | null)[];
	/** Per landing (map order): null is an open 3:1 landing, else the 2:1 resource. */
	landings: (number | null)[];
	robber: number;
	buildings: (Building | null)[];
	roads: (number | null)[];
	dice: [number, number] | null;
	players: SeatView[];
	longest: number | null;
	largest: number | null;
	bank: Counts;
	devDeck: number;
	devPlayed: boolean;
	freeRoads: number;
	offers: Offer[];
	events: Event[];
	/** How many events were ever logged: the last of `events` is number `seq - 1`. */
	seq: number;
	/** R9.3: how the game went, once it is over: where everyone stood each turn, and the rolls. */
	tally: {
		turns: { points: number[]; got: number[] }[];
		/** How often 2 to 12 came up. */
		rolls: number[];
	} | null;
	winner: number | null;
	outcome: Place[] | null;
	finalPoints: number[] | null;
	/** Ashfleet's board and standings (null in the base game). */
	ashfleet: AshView | null;
	tidewild: TideView | null;
}

export interface HandCard {
	card: number;
	resource: number | null;
}

export interface DevCard {
	card: number;
	dev: Dev | null;
	fresh: boolean;
}

export interface PrivateView {
	seat: number;
	hand: HandCard[];
	counts: Counts;
	devs: DevCard[];
	points: number;
	roadSides: number[];
	settlementCorners: number[];
	cityCorners: number[];
	ashfleet: AshPrivate | null;
	tidewild: TidePrivate | null;
}

export type Action =
	| { type: 'settle'; corner: number; side: number }
	| { type: 'roll' }
	| { type: 'discard'; cards: number[] }
	| { type: 'robber'; hex: number; victim: number | null }
	| { type: 'road'; side: number; pay: number[] }
	| { type: 'settlement'; corner: number; pay: number[] }
	| { type: 'city'; corner: number; pay: number[] }
	| { type: 'buy'; pay: number[] }
	/** `dev` is the card's kind, declared so the engine can refuse a bad play before showing it. */
	| { type: 'play'; card: number; dev: Dev; resources: number[] }
	| { type: 'bank'; good: number; give: number[]; take: number }
	| { type: 'offer'; to: number | null; give: number[]; want: Counts }
	| { type: 'accept'; id: number; give: number[] }
	| { type: 'decline'; id: number }
	| { type: 'choose'; id: number; seat: number }
	| { type: 'withdraw'; id: number }
	| { type: 'claim'; relics: number[] }
	| { type: 'stopRoads' }
	| { type: 'end' }
	/** Ashfleet's actions (`ASHFLEET.md`). */
	| { type: 'ash'; act: AshAction }
	| { type: 'tide'; act: TideAction };

export const RESOURCES = ['lumber', 'brick', 'wool', 'grain', 'ore'] as const;
export const RESOURCE_NAMES = ['Lumber', 'Brick', 'Wool', 'Grain', 'Ore'];
/** Every good a hand can hold: the resources, then Ashfleet's commodities (A1.2). */
export const GOODS = [...RESOURCES, 'paper', 'cloth', 'coin'] as const;
export const GOOD_NAMES = [...RESOURCE_NAMES, 'Paper', 'Cloth', 'Coin'];

export const TERRAIN_NAMES: Record<Terrain, string> = {
	forest: 'Forest',
	hills: 'Hills',
	pasture: 'Pasture',
	fields: 'Fields',
	mountain: 'Mountain',
	desert: 'Desert',
	sea: 'Sea',
	vein: 'Ember vein',
	mist: 'Mist'
};

// The engine's tables (`rules.rs`), generated: `UPDATE_RULES=1 cargo test -p game_emberholm`.
export const YIELDS: Record<Terrain, number | null> = rules.yields;

export const DEV_NAMES: Record<Dev, string> = {
	knight: 'Knight',
	trailblazers: 'Trailblazers',
	harvest: 'Good harvest',
	corner: 'Corner the market',
	relic: 'Relic'
};

export const DEV_TEXT: Record<Dev, string> = {
	knight: 'Move the robber and take a card from someone beside it.',
	trailblazers: 'Lay two roads for free.',
	harvest: 'Take any two resources from the bank.',
	corner: 'Name a resource: everyone else hands you all of theirs.',
	relic: 'One point, kept hidden until you win with it.'
};

/** R6.1 */
export const COSTS = rules.costs as Record<'road' | 'settlement' | 'city' | 'card', Counts>;
export const WIN_POINTS = rules.winPoints;
export const HAND_LIMIT = rules.handLimit;
/** Pieces each player has for the whole game. */
export const PIECES = rules.pieces as Record<'road' | 'settlement' | 'city', number>;

/** Ways to roll `n` with two dice. */
export function pips(n: number): number {
	return n <= 7 ? n - 1 : 13 - n;
}

export interface MapHex {
	index: number;
	q: number;
	r: number;
	x: number;
	y: number;
	corners: number[];
	sides: number[];
	neighbours: number[];
}
export interface MapCorner {
	index: number;
	x: number;
	y: number;
	hexes: number[];
	sides: number[];
	neighbours: number[];
}
export interface MapSide {
	index: number;
	a: number;
	b: number;
	hexes: number[];
}
export interface IslandMap {
	hexes: MapHex[];
	corners: MapCorner[];
	sides: MapSide[];
	landings: { side: number; x: number; y: number }[];
	coast: number[];
}

/**
 * Every board, generated from the engine (`agora_hex` via `map.rs`, `UPDATE_MAP=1`): the two
 * editions' islands and Tidewild's scenario maps, by name.
 */
export const MAPS: Record<string, IslandMap> = {
	standard: standardMap as IslandMap,
	large: largeMap as IslandMap,
	'newShores-standard': newShoresStandardMap as IslandMap,
	'newShores-large': newShoresLargeMap as IslandMap,
	'archipelago-standard': archipelagoStandardMap as IslandMap,
	'archipelago-large': archipelagoLargeMap as IslandMap,
	'fogbound-standard': fogboundStandardMap as IslandMap,
	'fogbound-large': fogboundLargeMap as IslandMap,
	'ashenDivide-standard': ashenDivideStandardMap as IslandMap,
	'ashenDivide-large': ashenDivideLargeMap as IslandMap
};

/** The name of the board a table plays on (`MAPS`). */
export function mapOf(pub: Pick<PublicView, 'island' | 'tidewild'>): string {
	return pub.tidewild?.map ?? pub.island;
}

/** Whose route is on `side`: a road, or a module's other kind (Tidewild's ships). */
export function routeOf(pub: Pick<PublicView, 'roads' | 'tidewild'>, side: number): number | null {
	return pub.roads[side] ?? pub.tidewild?.ships[side] ?? null;
}

/** What one edition holds (R1.2–R1.7), generated from `rules.rs` (`UPDATE_RULES=1`). */
export interface Edition {
	seats: [number, number];
	hexes: number;
	terrains: Record<Terrain, number>;
	tokens: number[];
	landings: (number | null)[];
	perResource: number;
	devDeck: Record<Dev, number>;
	turns: 'single' | 'paired';
}

export const EDITIONS = rules.editions as Record<Island, Edition>;

export const ZERO: Counts = [0, 0, 0, 0, 0, 0, 0, 0];

export function total(c: Counts): number {
	return c.reduce((a, b) => a + b, 0);
}

/** Cards from a hand making up `want`, or null if it isn't there. */
export function pickCards(hand: HandCard[], want: Counts): number[] | null {
	const need = [...want, 0, 0, 0].slice(0, 8);
	const out: number[] = [];
	for (const h of hand) {
		if (h.resource !== null && need[h.resource] > 0) {
			need[h.resource]--;
			out.push(h.card);
		}
	}
	return need.every((n) => n === 0) ? out : null;
}

export function affords(have: Counts, cost: Counts): boolean {
	return cost.every((n, r) => (have[r] ?? 0) >= n);
}

/** "2 lumber and a grain". */
export function countsText(c: Counts): string {
	const parts = c.flatMap((n, r) =>
		n === 0 ? [] : [n === 1 ? `${r === 4 ? 'an' : 'a'} ${GOODS[r]}` : `${n} ${GOODS[r]}`]
	);
	if (parts.length <= 1) return parts[0] ?? 'nothing';
	return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
