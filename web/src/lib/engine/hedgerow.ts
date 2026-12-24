/** Hedgerow views and actions as the engine serializes them (crates/games/hedgerow). */
import type { Place } from './index.js';

export type { Place };

export const FOODS = ['grub', 'seed', 'berry', 'fish', 'vole'] as const;
export type Food = (typeof FOODS)[number];
/** A die: a food, or grub or seed as its taker likes. */
export type Face = Food | 'either';
/** Food of each kind, in the order of {@link FOODS}. */
export type Purse = [number, number, number, number, number];

export const HABITATS = ['copse', 'meadow', 'mere'] as const;
export type Habitat = (typeof HABITATS)[number];
export type Nest = 'ground' | 'tussock' | 'branch' | 'hole' | 'odd' | 'none';
export type Family =
	| 'wildfowl'
	| 'waterbird'
	| 'wader'
	| 'seabird'
	| 'prey'
	| 'gamebird'
	| 'woodlander'
	| 'warbler'
	| 'thrush'
	| 'finch';

export interface Spot {
	habitat: Habitat;
	col: number;
}

export interface Perch {
	card: number;
	bird: number;
	eggs: number;
	stored: Purse;
	tucked: number;
	/** A watching bird that has acted since its owner's last turn. */
	watched: boolean;
}

export type Paid =
	{ type: 'card'; of: number } | { type: 'food'; of: Food } | { type: 'egg'; of: Spot };

/** Which birds an egg may go to. */
export type Where = { type: 'any' } | { type: 'here' } | { type: 'nest' | 'other'; nest: Nest };

/** The choice being made. The steps that need nobody never show. */
export type Step =
	| { type: 'dice'; left: number; base: boolean }
	| { type: 'from'; food: Food; all: boolean; store: Spot | null }
	| { type: 'any'; left: number }
	| { type: 'lay'; left: number; on: Where; by: Spot | null; single: boolean; base: boolean }
	| { type: 'draw'; left: number; drop: boolean }
	| { type: 'extra'; habitat: Habitat }
	| { type: 'swap'; spot: Spot; bird: number }
	| { type: 'confirm'; spot: Spot; bird: number }
	| { type: 'first' }
	| { type: 'copy'; spot: Spot; hunts: boolean }
	| { type: 'more'; habitat: Habitat }
	| { type: 'study' }
	| { type: 'deal' }
	| { type: 'drop'; count: number }
	| { type: 'move'; spot: Spot };

export interface PlayerView {
	kept: boolean;
	food: Purse;
	rows: [Perch[], Perch[], Perch[]];
	/** Turns left this round. */
	left: number;
	hand: number;
	studies: number;
	/** Points on the table: all but the studies. */
	points: number;
	/** Birds to drop at the end of the turn. */
	drop: number;
}

export interface SurveyView {
	survey: number;
	/** By seat, then the Twitcher. */
	counts: number[];
	points: number[] | null;
}

export interface TwitcherView {
	study: number;
	eggs: number;
	spotted: number[];
	unseen: number;
	marks: number;
	points: number;
	plans: number;
}

export interface Final {
	birds: number;
	studies: { study: number; count: number; points: number }[];
	surveys: number;
	eggs: number;
	stored: number;
	tucked: number;
	total: number;
	food: number;
}

export type Event =
	| { type: 'kept'; seat: number; birds: number; sent: number[] }
	| { type: 'rolled'; tray: Face[] }
	| { type: 'used'; seat: number; habitat: Habitat }
	| { type: 'played'; seat: number; bird: number; spot: Spot; food: Purse; eggs: Spot[] }
	| { type: 'took'; seat: number; face: Face; food: Food; spot: Spot | null }
	| { type: 'gained'; seat: number; food: Food; count: number; spot: Spot | null }
	| { type: 'laid'; seat: number; spots: Spot[] }
	| { type: 'drewPath'; seat: number; slot: number; bird: number }
	| { type: 'drewDeck'; seat: number; count: number }
	| { type: 'power'; seat: number; spot: Spot; bird: number }
	| { type: 'gave'; seat: number; paid: Paid; bird: number | null }
	| { type: 'tucked'; seat: number; spot: Spot; count: number }
	| { type: 'hunted'; seat: number; spot: Spot; bird: number; caught: boolean }
	| { type: 'searched'; seat: number; spot: Spot; dice: Face[]; food: Food; found: boolean }
	| { type: 'studied'; seat: number }
	| { type: 'dealt'; birds: number[] }
	| { type: 'chose'; seat: number; bird: number }
	| { type: 'dropped'; seat: number; birds: number[] }
	| { type: 'moved'; seat: number; from: Spot; to: Spot }
	| { type: 'refilled'; slots: number[] }
	| { type: 'planned'; plan: number }
	| { type: 'twitcherFed'; face: Face; count: number }
	| { type: 'twitcherLaid'; count: number }
	| { type: 'twitcherDrew' }
	| { type: 'twitcherSpotted'; bird: number; slot: number }
	| { type: 'twitcherMarked'; by: number }
	| { type: 'surveyed'; round: number; counts: number[]; points: number[] }
	| { type: 'round'; round: number; start: number };

export interface PublicView {
	cfg: {
		surveys: 'most' | 'each';
		twitcher: 'casual' | 'keen' | 'obsessed';
		competitive: boolean;
	};
	phase: 'dealing' | 'keeping' | 'playing' | 'scoring' | 'over';
	start: number;
	current: number | null;
	/** From 1. */
	round: number;
	tray: Face[];
	path: (number | null)[];
	/** Birds turned up for everyone to take one of. */
	table: { card: number; bird: number }[];
	deck: number;
	/** Face up, the newest last. */
	discards: number[];
	surveys: SurveyView[];
	players: PlayerView[];
	ask: { seat: number; step: Step } | null;
	twitcher: TwitcherView | null;
	events: Event[];
	eventCount: number;
	/** Points on the table after each round, by seat, then the Twitcher. */
	history: number[][];
	finals: Final[];
	outcome: Place[] | null;
}

export interface HandCard {
	card: number;
	bird: number;
}

export interface StudyView {
	card: number;
	study: number;
	count: number;
	points: number;
}

export interface PrivateView {
	seat: number;
	hand: HandCard[];
	studies: StudyView[];
	offered: StudyView[];
}

export type Action =
	| { type: 'keep'; birds: number[]; study: number; food: Purse }
	| { type: 'play'; card: number; bird: number; habitat: Habitat; food: Purse; eggs: Spot[] }
	| { type: 'use'; habitat: Habitat }
	| { type: 'take'; face: Face; food: Food }
	| { type: 'reroll' }
	| { type: 'pick'; food: Food }
	| { type: 'lay'; spots: Spot[]; pay: Food | null }
	| { type: 'drawPath'; slot: number }
	| { type: 'drawDeck' }
	| { type: 'give'; paid: Paid }
	| { type: 'yes' }
	| { type: 'first'; seat: number }
	| { type: 'copy'; spot: Spot }
	| { type: 'choose'; card: number }
	| { type: 'drop'; cards: number[] }
	| { type: 'move'; habitat: Habitat }
	| { type: 'skip' };

/** Hedgerow has no moves a client makes by itself. */
export function hedgerowAutoMoves(): null {
	return null;
}
