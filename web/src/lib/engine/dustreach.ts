/** Dustreach views and actions as the engine serializes them (crates/games/dustreach). */
import type { Place } from './index.js';

export type { Place };

export type Terrain = 'coastal' | 'hills' | 'outback';

export interface Tile {
	level: number;
	/** Index into the tile pool (`rules.json` `tiles`); null until flipped. */
	face: number | null;
	damage: number;
	late: boolean;
	by: number[];
}

export interface Farm {
	seat: number;
	kind: number;
	blighted: boolean;
}

export interface HexState {
	tiles: Tile[];
	/** Coal, iron, gold, phosphate. */
	resources: [number, number, number, number];
	farm: Farm | null;
}

export interface Track {
	a: number;
	b: number;
	seat: number;
}

export interface Player {
	port: number | null;
	stock: [number, number, number, number];
	units: number[];
	boxes: number[];
	cards: number[];
	claimed: number[];
	alone: number;
	claimedVp: number;
}

export interface StepReport {
	card: number;
	dealt: [number, number][];
	cubes: number;
	air: number;
	sanity: number;
	destroyed: number[];
	killed: number[];
}

export interface Combat {
	seat: number;
	hex: number;
	units: number[];
	cubes: number[];
	steps: number;
	/** Sanity left in this fight. */
	sanity: number;
	used: number[];
	/** Cubes still to put on a stack. */
	owed: number;
	/** An Old One card drawn and waiting to count. */
	drawn: number | null;
	broken: boolean;
	last: StepReport | null;
}

export interface Look {
	seat: number;
	cards: number[];
}

export type Event =
	| { type: 'activated'; space: number; revelation: number | null }
	| { type: 'moved'; from: number; to: number; face: number }
	| { type: 'blighted'; hex: number }
	| { type: 'flipped'; hex: number; face: number }
	| { type: 'claimed'; seat: number; face: number; vp: number }
	| { type: 'portLost'; seat: number };

export interface Ending {
	sleepers: number;
	sleepersWin: boolean;
	portLost: number | null;
}

export interface PublicView {
	turn: number | null;
	scores: number[];
	sleepers: number;
	seats: number;
	phase: 'ports' | 'playing' | 'over';
	pos: number[];
	old: number;
	players: Player[];
	hexes: HexState[];
	tracks: Track[];
	supply: number[];
	display: number[];
	deck: number[];
	top: number[];
	look: Look | null;
	/** Farms a Sleeper stands on whose owner may still attack: `[seat, hex]`. */
	guards: [number, number][];
	lost: number | null;
	combat: Combat | null;
	pending: unknown;
	events: Event[];
	seq: number;
	outcome: Place[] | null;
	ending: Ending | null;
}

export interface PrivateView {
	seat?: number;
}

export interface FarmPlace {
	hex: number;
	kind: number;
}
export interface TradeStep {
	export: boolean;
	good: number;
}

export type Action =
	| { type: 'placePort'; hex: number }
	| { type: 'rail'; slot: 0 | 1; tracks: [number, number][] }
	| { type: 'mine'; hex: number; good: number }
	| { type: 'buy'; unit: number; count: number }
	| { type: 'farm'; farms: FarmPlace[] }
	| { type: 'recruit'; pick: number | null }
	| { type: 'keep'; keep: number; swap: number | null }
	| { type: 'refresh'; discard: number[] }
	| { type: 'trade'; steps: TradeStep[] }
	| { type: 'attack'; hex: number; force: number[] }
	| { type: 'play'; card: number; targets: number[] }
	| { type: 'use'; card: number; target: number | null; unit: number | null }
	| { type: 'retrieve' }
	| { type: 'continue' }
	| { type: 'withdraw' }
	| { type: 'withdrawAir' }
	| { type: 'withdrawGround' }
	| { type: 'assign'; unit: number }
	| { type: 'resolve' }
	| { type: 'decline' };

/** Dustreach has no moves a client makes by itself. */
export function dustreachAutoMoves(): Action | null {
	return null;
}
