/** Taproom views and actions as the engine serializes them (crates/games/taproom). */
import type { Place } from './index.js';

export type { Place };

export type Kind = 'barback' | 'dishwasher' | 'server' | 'table' | 'brewer';
/** The nine tiles that flip (T5.2), in the engine's order (`Tile::ALL`). */
export type Tile =
	| 'tables'
	| 'server'
	| 'cashbox'
	| 'monk'
	| 'dishwasher'
	| 'safe'
	| 'barrel'
	| 'brewer'
	| 'storage';

export type Space =
	| { type: 'table'; index: number }
	| { type: 'cashbox' }
	| { type: 'brewer' }
	| { type: 'barrel' }
	| { type: 'monk' };

export type SpaceName = 'table' | 'cashbox' | 'brewer' | 'barrel' | 'monk';

export interface Die {
	id: number;
	value: number;
	/** White dice come from the draft; the others are in the seat's colour. */
	white: boolean;
	at: Space | null;
}

export type PhaseName =
	'setup' | 'opening' | 'bonus' | 'draw' | 'roll' | 'draft' | 'plan' | 'serve' | 'scoring' | 'over';

export type DrawState = 'drawing' | 'deciding' | 'done';

export interface TableView {
	/** The card's face (`rules.json` numbering). */
	face: number;
	/** Nobles stacked here (1 for anything else). */
	count: number;
}

export interface PlayerView {
	/** `Tile` order. */
	upgraded: boolean[];
	storedThalers: number;
	storedBeer: number;
	monastery: number;
	counterGuests: number;
	tables: (TableView | null)[];
	tableCapacity: number;
	/** Tavern cards drawn this turn, by `Kind` order. */
	drawn: [number, number, number, number, number];
	draw: DrawState;
	dice: Die[];
	dishCap: number;
	used: Space[];
	thalers: number;
	beer: number;
	/** Tavern card types already bought this turn. */
	bought: boolean[];
	recruited: boolean;
	denied: number;
	deck: number;
	discard: number;
	score: number | null;
	/** Points so far, by kind of card (T11.2): every card gained or lost is public. */
	worth: Worth;
}

export interface Worth {
	nobles: number;
	guests: number;
	/** Tavern cards. */
	staff: number;
}

/** One evening, by seat: points as it closed, and what it brought in. */
export interface Evening {
	points: number[];
	thalers: number[];
	beer: number[];
}

export interface GuestView {
	card: number;
	face: number | null;
}

export interface PublicView {
	phase: PhaseName;
	turn: number;
	turns?: number;
	start: number;
	serving: number | null;
	round: number;
	players: PlayerView[];
	display: GuestView[];
	pile3: number;
	pile3Top: GuestView | null;
	guestDraw: number;
	/** Tavern cards left, by `Kind` order. */
	supply: [number, number, number, number, number];
	nobles: number;
	/** The coaster in front of each seat: its dice values. */
	coasters: number[][];
	picked: boolean[];
	ready: boolean[];
	chosen: boolean[];
	outcome: Place[] | null;
	/** How the game went, once it is over (T11.2). */
	tally: {
		worth: Worth[];
		evenings: Evening[];
		/** The faces of every card each seat ended with. */
		cards: number[][];
	} | null;
}

export interface PrivateView {
	seat: number;
}

export type Action =
	| { type: 'choose'; option: number }
	| { type: 'freeUpgrade'; tile: Tile }
	| { type: 'redo' }
	| { type: 'keep' }
	| { type: 'pick'; index: number }
	| { type: 'place'; die: number; space: Space }
	| { type: 'unplace'; die: number }
	| { type: 'ready' }
	| { type: 'remove'; die: number }
	| { type: 'buy'; kind: Kind }
	| { type: 'upgrade'; tile: Tile; returns: number }
	| { type: 'recruit'; card: number }
	| { type: 'nobles'; count: number }
	| { type: 'counter' }
	| { type: 'deny'; table: number }
	| { type: 'skip' }
	| { type: 'done' };

export const KINDS: Kind[] = ['barback', 'dishwasher', 'server', 'table', 'brewer'];
export const TILES: Tile[] = [
	'tables',
	'server',
	'cashbox',
	'monk',
	'dishwasher',
	'safe',
	'barrel',
	'brewer',
	'storage'
];

export const KIND_NAME: Record<Kind, string> = {
	barback: 'Barback',
	dishwasher: 'Dishwasher',
	server: 'Server',
	table: 'Table',
	brewer: 'Brewer'
};

export const TILE_NAME: Record<Tile, string> = {
	tables: 'Tables',
	server: 'Server',
	cashbox: 'Cashbox',
	monk: 'Monk',
	dishwasher: 'Dishwasher',
	safe: 'Safe',
	barrel: 'Barrel',
	brewer: 'Brewer',
	storage: 'Beer Storage'
};

export function sameSpace(a: Space, b: Space): boolean {
	return a.type === b.type && (a.type !== 'table' || a.index === (b as { index: number }).index);
}

/** Taproom has no moves a client makes by itself. */
export function taproomAutoMoves(): null {
	return null;
}
