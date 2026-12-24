/** Colossi views and actions as the engine serializes them (crates/games/colossi). */
import type { Place } from './index.js';

export type { Place };

/** A set of goods, one bit each, in the order of `GOODS`. */
export type GoodSet = number;
export type Family = 'raw' | 'craft' | 'civic' | 'trade' | 'war' | 'learning' | 'guild';
export type Discipline = 'stars' | 'numbers' | 'healing';
export type Who = 'you' | 'neighbours' | 'three';
export type Power = 'masterBuilders' | 'toll' | 'heritage' | 'truce' | 'shrewd';
export type Count =
	{ of: 'family'; family: Family } | { of: 'stages' } | { of: 'victories' } | { of: 'chained' };

export type Effect =
	| { type: 'goods'; units: GoodSet[] }
	| { type: 'points'; n: number }
	| { type: 'coins'; n: number }
	| { type: 'per'; count: Count; who: Who; coins: number; points: number }
	| { type: 'arms'; n: number }
	| { type: 'study'; discipline: Discipline }
	| { type: 'studyAny' }
	| { type: 'discount'; goods: GoodSet; side: 'left' | 'right' | 'both' }
	| { type: 'power'; power: Power };

export type PhaseName = 'setup' | 'sides' | 'shuffling' | 'dealing' | 'pick' | 'over';

/** Coins to each neighbour. */
export interface Pay {
	left: number;
	right: number;
}

export interface Conflict {
	age: number;
	foe: number;
	points: number;
}

export interface CityView {
	monument: number;
	/** 0 day, 1 night; null until it is known. */
	side: number | null;
	stages: number;
	coins: number;
	built: number[];
	chained: number;
	giftUsed: boolean;
	conflicts: Conflict[];
	arms: number;
	learning: [number, number, number];
	learningAny: number;
	makes: GoodSet[];
	sells: GoodSet[];
	/** As things stand now. */
	points: number;
}

export type Deed =
	| { type: 'built'; building: number; means: Means }
	| { type: 'raised'; stage: number }
	| { type: 'sold' };

export interface Play {
	seat: number;
	deed: Deed;
	pay: Pay;
	/** To the bank. */
	fee: number;
	/** From the bank. */
	gained: number;
	/** From the neighbours. */
	earned: number;
}

/** How a building comes to stand. */
export type Means = 'paid' | 'chained' | 'gift';

export type Event =
	| { type: 'age'; age: number }
	| { type: 'picks'; age: number; pick: number; plays: Play[] }
	| { type: 'war'; age: number; arms: number[] };

export type Column =
	'conflicts' | 'treasury' | 'monument' | 'civic' | 'learning' | 'trade' | 'guilds';

export type Source =
	| { type: 'conflict'; age: number; foe: number }
	| { type: 'coins'; n: number }
	| { type: 'stage'; n: number }
	| { type: 'building'; id: number }
	| { type: 'discipline'; discipline: number; n: number }
	| { type: 'sets'; n: number };

export interface Final {
	lines: { column: Column; source: Source; points: number }[];
	total: number;
}

export interface PublicView {
	seats: number;
	phase: PhaseName;
	age: number;
	/** Picks made this age. */
	pick: number;
	cities: CityView[];
	events: Event[];
	/** Points of every seat after each pick. */
	history: number[][];
	finals: Final[];
	outcome: Place[] | null;
}

/** Whether something can be paid for, and how. */
export interface Offer {
	pays: Pay[];
	/** Allowed too, but dearer: for both neighbours, or paying where a chain is free. */
	others: Pay[];
	chained: boolean;
	gift: boolean;
	twin: boolean;
	/** By good: what nobody within reach makes. */
	missing: number[];
	short: number;
}

export interface Held {
	card: number;
	building: number | null;
	offer: Offer | null;
}

export interface PrivateView {
	seat: number;
	hand: Held[];
	/** The next stage; null once the monument is finished. */
	raise: Offer | null;
}

export type Action =
	| { type: 'side'; side: number }
	| { type: 'build'; card: number; building: number; pay: Pay; means: Means }
	| { type: 'raise'; card: number; pay: Pay }
	| { type: 'sell'; card: number };

/** Colossi has no moves a client makes by itself. */
export function colossiAutoMoves(): null {
	return null;
}
