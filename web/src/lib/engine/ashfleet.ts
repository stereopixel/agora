/**
 * Ashfleet, Emberholm's rules expansion (crates/games/emberholm/ASHFLEET.md): its views, actions
 * and tables as the engine serializes them. The numbers come from `rules.json`, generated from
 * the engine (`UPDATE_RULES=1 cargo test -p game_emberholm`); names and card texts are the UI's.
 */
import rules from '#lib/games/emberholm/rules.json';

/** Card counts by good: lumber, brick, wool, grain, ore, then paper, cloth, coin. */
export type Goods = number[];

export type Track = 'trade' | 'politics' | 'science';
export const TRACKS: Track[] = ['trade', 'politics', 'science'];

export type Progress =
	| 'wharf'
	| 'broker'
	| 'factor'
	| 'convoy'
	| 'hoard'
	| 'levy'
	| 'tithe'
	| 'charter'
	| 'turncoat'
	| 'envoy'
	| 'plot'
	| 'arsonist'
	| 'informer'
	| 'rally'
	| 'alliance'
	| 'augury'
	| 'hoist'
	| 'mason'
	| 'surveyor'
	| 'paddies'
	| 'kiln'
	| 'quarry'
	| 'press'
	| 'pathfinders'
	| 'armourer';

export interface Guard {
	owner: number;
	/** 1 militia, 2 veteran, 3 champion. */
	rank: number;
	active: boolean;
}

/** What the table waits on (A7). */
export type Ask =
	| { type: 'pillage' }
	| { type: 'defend' }
	| { type: 'overflow' }
	| { type: 'cistern' }
	| { type: 'retreat'; from: number; guard: Guard }
	| { type: 'surrender'; by: number }
	| { type: 'recruit'; rank: number; active: boolean }
	| { type: 'gift'; by: number }
	| { type: 'halve' }
	| { type: 'owe'; by: number; goods: number[]; swap: (number | null)[] }
	| { type: 'inform'; from: number }
	| { type: 'broker'; from: number };

export interface AshSeat {
	/** Trade, Politics, Science. */
	levels: [number, number, number];
	held: number;
	shown: Progress[];
	shields: number;
	strength: number;
	handLimit: number;
	owed: number;
}

export interface AshView {
	guards: (Guard | null)[];
	palisades: boolean[];
	/** Trade, Politics, Science: the corner holding each metropolis. */
	metropolises: [number | null, number | null, number | null];
	fleet: number;
	fleetSteps: number;
	attacks: number;
	fleetStrength: number;
	island: number;
	/** The event die: 0–2 a ship, 3 Trade, 4 Politics, 5 Science. */
	event: number | null;
	shieldsLeft: number;
	factor: [number, number] | null;
	convoy: number | null;
	hoist: boolean;
	fresh: number[];
	decks: [number, number, number];
	players: AshSeat[];
	ask: Ask | null;
	ratios: Goods[];
}

export interface AshPrivate {
	held: { card: number; kind: Progress | null }[];
	raiseCorners: number[];
	palisadeCorners: number[];
	moves: [number, number][];
	/** Informer or Broker: the cards being chosen from (`id`: the card id, as far as you know). */
	shown: { card: number; id: number | null }[];
}

export type AshAction =
	| { type: 'palisade'; corner: number; pay: number[] }
	| { type: 'improve'; track: Track; pay: number[]; metropolis: number | null }
	| { type: 'raise'; corner: number; pay: number[] }
	| { type: 'promote'; corner: number; pay: number[] }
	| { type: 'activate'; corner: number; pay: number[] }
	| { type: 'move'; from: number; to: number }
	| { type: 'chase'; corner: number; hex: number; victim: number | null }
	| {
			type: 'use';
			card: number;
			kind: Progress;
			at: number[];
			seat: number | null;
			pay: number[];
	  }
	| { type: 'drop'; card: number }
	| { type: 'pillage'; corner: number }
	| { type: 'retreat'; corner: number }
	| { type: 'surrender'; corner: number }
	| { type: 'pick'; track: Track }
	| { type: 'take'; good: number }
	| { type: 'give'; cards: number[] }
	| { type: 'grab'; cards: number[] }
	| { type: 'recruit'; corner: number | null };

export type AshEvent =
	| { type: 'event'; face: number }
	| { type: 'fleet'; step: number }
	| { type: 'attack'; fleet: number; island: number; held: boolean }
	| { type: 'pillaged'; seat: number; at: number }
	| { type: 'shield'; seat: number }
	| { type: 'drew'; seat: number; track: Track }
	| { type: 'point'; seat: number; kind: Progress }
	| { type: 'used'; seat: number; kind: Progress }
	| { type: 'dropped'; seat: number }
	| { type: 'improved'; seat: number; track: Track; level: number }
	| { type: 'metropolis'; seat: number; track: Track; at: number }
	| { type: 'palisade'; seat: number; at: number }
	| { type: 'raised'; seat: number; at: number }
	| { type: 'promoted'; seat: number; at: number; rank: number }
	| { type: 'activated'; seat: number; at: number }
	| { type: 'moved'; seat: number; from: number; to: number }
	| { type: 'displaced'; seat: number; at: number; owner: number; to: number | null }
	| { type: 'removed'; seat: number; at: number }
	| { type: 'gave'; from: number; to: number; cards: Goods }
	| { type: 'took'; seat: number; cards: Goods }
	| { type: 'swapped'; a: number; b: number }
	| { type: 'cistern'; seat: number; good: number }
	| { type: 'factor'; seat: number; hex: number };

// ---- tables ---------------------------------------------------------------------------------

const A = rules.ashfleet;

export const ASH_COSTS = A.costs as Record<
	'palisade' | 'guard' | 'promote' | 'activate' | 'kiln',
	Goods
>;
export const FLEET_STEPS: number = A.fleetSteps;
export const HELD_LIMIT: number = A.heldLimit;
export const PALISADES: number = A.palisades;
export const MAX_LEVEL: number = A.maxLevel;
export const ASH_WIN_POINTS: number = rules.expansions.ashfleet.winPoints;
export const ASH_EDITIONS = A.editions as Record<
	'standard' | 'large',
	{ perCommodity: number; shields: number }
>;
/** The deck each card kind is in and how many there are (A8.1). */
export const PROGRESS_DECK = A.progress as {
	kind: Progress;
	track: Track;
	count: number;
	point: boolean;
}[];

/** The commodity each track is paid in (a good index). */
export const TRACK_GOOD: Record<Track, number> = { trade: 6, politics: 7, science: 5 };

export const TRACK_NAMES: Record<Track, string> = {
	trade: 'Trade',
	politics: 'Politics',
	science: 'Science'
};
/** A3.3: the level-3 ability of each track. */
export const ABILITY: Record<Track, { name: string; text: string }> = {
	trade: { name: 'Exchange', text: 'Trade 2 of one commodity for any good at the bank.' },
	politics: { name: 'Bastion', text: 'Promote veterans to champions.' },
	science: {
		name: 'Cistern',
		text: 'A roll that gives you nothing (not a 7) gives you a resource of your choice.'
	}
};
export const RANK_NAMES = ['', 'Militia', 'Veteran', 'Champion'];

export const PROGRESS_NAMES: Record<Progress, string> = {
	wharf: 'Wharf',
	broker: 'Broker',
	factor: 'Factor',
	convoy: 'Convoy',
	hoard: 'Hoard',
	levy: 'Levy',
	tithe: 'Tithe',
	charter: 'Charter',
	turncoat: 'Turncoat',
	envoy: 'Envoy',
	plot: 'Plot',
	arsonist: 'Arsonist',
	informer: 'Informer',
	rally: 'Rally',
	alliance: 'Alliance',
	augury: 'Augury',
	hoist: 'Hoist',
	mason: 'Mason',
	surveyor: 'Surveyor',
	paddies: 'Paddies',
	kiln: 'Kiln',
	quarry: 'Quarry',
	press: 'Press',
	pathfinders: 'Pathfinders',
	armourer: 'Armourer'
};

/** A9, in a sentence each. */
export const PROGRESS_TEXT: Record<Progress, string> = {
	wharf: 'Offer rivals one resource each; each who has a commodity gives you one for it.',
	broker: 'Look at the hand of a rival with more points and take 2 cards.',
	factor: 'Put the Factor by your building: 1 point, and its hex’s resource trades 2:1.',
	convoy: 'For the rest of your turn, trade one good of your choice 2:1.',
	hoard: 'Name a resource: every rival gives you 2 of it.',
	levy: 'Name a commodity: every rival gives you 1 of it.',
	tithe: 'Move the robber and take a card from each rival on its new hex.',
	charter: '1 point, shown when drawn.',
	turncoat: 'A rival removes a guard; you raise one of the same rank.',
	envoy: 'Remove an open road or ship (nothing of its owner’s at one end).',
	plot: 'Push a rival’s guard off a corner on your roads or ships.',
	arsonist: 'Every rival with at least your points discards half their hand.',
	informer: 'Look at a rival’s progress cards and take one.',
	rally: 'Activate all your guards for free.',
	alliance: 'Every rival with more points gives you 2 cards of their choice.',
	augury: 'Before rolling: choose both production dice.',
	hoist: 'Your next improvement this turn costs one commodity less.',
	mason: 'A free palisade.',
	surveyor: 'Swap two number tokens (not 2, 12, 6 or 8).',
	paddies: 'Take 2 grain for each field by your buildings.',
	kiln: 'Turn a settlement into a city for 2 ore and a grain.',
	quarry: 'Take 2 ore for each mountain by your buildings.',
	press: '1 point, shown when drawn.',
	pathfinders: 'Lay two roads for free.',
	armourer: 'Promote up to two of your guards for free.'
};

/** The event die's face (A2.1). */
export function eventFace(e: number): { ship: true } | { ship: false; track: Track } {
	return e >= 3 ? { ship: false, track: TRACKS[e - 3] } : { ship: true };
}

/**
 * A2.2: the lowest level on the opened track that draws a card when the red die shows `red`
 * (mirrors the engine's `draws`: level ≥ red − 1, and at least 1).
 */
export function gateLevel(red: number): number {
	return Math.max(1, red - 1);
}

/** Card id → the progress kind, as the engine numbers them (ids 13 on, in deck order). */
export function progressOfId(id: number): Progress | null {
	return id >= 13 ? (PROGRESS_DECK[id - 13]?.kind ?? null) : null;
}

/** Card id → the good (0–7), or null. */
export function goodOfId(id: number): number | null {
	if (id >= 0 && id <= 4) return id;
	if (id >= 10 && id <= 12) return id - 5;
	return null;
}
