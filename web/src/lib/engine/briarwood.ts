/** Briarwood views and actions as the engine serializes them (crates/games/briarwood). */
import type { Place } from './index.js';

export type { Place };

export type Suit = 'bird' | 'fox' | 'rabbit' | 'mouse';
export type Faction = 'marquise' | 'eyrie' | 'alliance' | 'vagabond';
export type Lord = 'architect' | 'orator' | 'marshal' | 'tyrant';
export type Column = 'recruit' | 'move' | 'battle' | 'build';
export type Works = 'mill' | 'workshop' | 'lodge';
export type Building = 'mill' | 'workshop' | 'lodge' | 'eyrie' | 'den' | 'ruin';
export type Token = 'timber' | 'dam' | 'unrest';
export type Item = 'boots' | 'sword' | 'crossbow' | 'hammer' | 'kettle' | 'coins' | 'bag' | 'torch';
export type BoardId = 'standard' | 'frost';
export type Effect =
	| 'barkArmour'
	| 'noQuarter'
	| 'grandClaim'
	| 'tunnellers'
	| 'rabbitExchange'
	| 'bootmaker'
	| 'warBurrow'
	| 'highwayRobbery'
	| 'titheReeve'
	| 'eavesdroppers'
	| 'pathfinders';

export interface Config {
	board: BoardId;
	advanced: boolean;
}

export interface CardView {
	card: number;
	/** The card's id in `rules.json` `cards`; null while it is hidden from this seat. */
	face: number | null;
}

export interface GladeView {
	suit: Suit;
	/** Warriors of the Marquise, the Eyrie and the Alliance. */
	warriors: [number, number, number];
	buildings: Building[];
	tokens: Token[];
	ruler: Faction | null;
}

export interface Player {
	faction: Faction | null;
	score: number;
	dominance: number | null;
	crafted: Item[];
}

export interface SeatView extends Player {
	hand: number;
	area: CardView[];
}

export interface Marquise {
	warriors: number;
	timber: number;
	/** Mills, workshops, lodges on the board. */
	built: [number, number, number];
	dam: number | null;
	toPlace: Works[];
}

export interface Eyrie {
	warriors: number;
	eyries: number;
	lord: Lord | null;
	spent: Lord[];
	stewards: Column[];
	start: number | null;
}

export interface Alliance {
	warriors: number;
	/** Unrest still on the track. */
	unrest: number;
	captains: number;
	/** Face-down supporters. */
	supporters: number;
	/** Suits of the dens still in the box. */
	dens: Suit[];
}

export type Character = 'pickpocket' | 'mender' | 'warden';
export type Standing = 'wary' | 'friendlyOne' | 'friendlyTwo' | 'allied' | 'hostile';
export type Spot = { glade: number } | { forest: number };
export interface WItem {
	item: Item;
	up: boolean;
	damaged: boolean;
}
export interface Allies {
	faction: Faction;
	count: number;
}

export interface Vagabond {
	character: Character | null;
	place: Spot | null;
	items: WItem[];
	/** Toward the Marquise, the Eyrie and the Alliance. */
	standing: [Standing, Standing, Standing];
	/** Aids this turn that haven't yet moved a marker. */
	aided: [number, number, number];
	coalition: number | null;
	quests: CardView[];
	done: CardView[];
	questDeck: number;
	/** Who it could join in a coalition now. */
	partners: number[];
}

export interface EdictView {
	column: Column;
	stewards: number;
	cards: CardView[];
}

export interface Move {
	from: number;
	to: number;
	count: number;
}
export interface Played {
	card: number;
	face: number;
}
export interface EdictSlot {
	column: Column;
	/** A card from hand; null for a Steward. */
	card: number | null;
}
export interface EdictAdd {
	card: number;
	face: number;
	column: Column;
}

export type Stage =
	| { type: 'dawnStart' }
	| { type: 'dawn'; step: number }
	| { type: 'dawnFree' }
	| { type: 'dayStart' }
	| { type: 'day' }
	| { type: 'duskStart' }
	| { type: 'dusk'; step: number };

export interface Turn {
	seat: number;
	stage: Stage;
	used: Effect[];
	activated: number[];
	actions: number;
	crafting: boolean;
	recruited: boolean;
	column: number;
	todo: EdictSlot[];
}

export type SetupStep =
	| { type: 'pick'; left: number[] }
	| { type: 'faction'; faction: Faction }
	| { type: 'keep'; left: number[] };

export type Phase = { type: 'setup'; step: SetupStep } | { type: 'playing' } | { type: 'over' };

export type Prompt =
	| { type: 'ambush'; seat: number }
	| { type: 'foil'; seat: number }
	| { type: 'effects'; seat: number }
	| { type: 'losses'; seat: number; glade: number; count: number }
	| { type: 'mend'; seat: number; glade: number; count: number }
	| { type: 'lord'; seat: number }
	| { type: 'eyrie'; seat: number }
	| { type: 'discard'; seat: number }
	| { type: 'outcry'; seat: number; glade: number }
	| { type: 'purge'; seat: number; glade: number }
	| { type: 'trim'; seat: number }
	| { type: 'allies'; seat: number }
	| { type: 'damage'; seat: number; count: number }
	| { type: 'capacity'; seat: number; count: number };

export type BattleStage = 'ambush' | 'foil' | 'ambushed' | 'roll' | 'effects' | 'losses';

export interface Battle {
	glade: number;
	attacker: number;
	defender: number;
	stage: BattleStage;
	ambush: number | null;
	dice: [number, number] | null;
	rolled: [number, number];
	extra: [number, number];
	armour: [boolean, boolean];
	hits: [number, number];
	losses: [[Building[], Token[]] | null, [Building[], Token[]] | null];
	/** The faction fighting as the attacking Vagabond's own. */
	allies: Faction | null;
	wounds: [[number[], number] | null, [number[], number] | null];
	/** Allies lost and items damaged over the battle. */
	tally: [number, number];
}

export type Event =
	| { type: 'picked'; seat: number; faction: Faction }
	| { type: 'moved'; seat: number; from: number; to: number; count: number }
	| {
			type: 'placed';
			seat: number;
			glade: number;
			building: Building | null;
			token: Token | null;
			warriors: number;
	  }
	| { type: 'battle'; glade: number; attacker: number; defender: number }
	| { type: 'ambushed'; seat: number; foiled: boolean }
	| { type: 'rolled'; dice: [number, number]; attacker: number; defender: number }
	| {
			type: 'removed';
			glade: number;
			faction: Faction;
			warriors: number;
			buildings: Building[];
			tokens: Token[];
	  }
	| { type: 'mended'; glade: number; count: number }
	| { type: 'crafted'; seat: number; face: number }
	| { type: 'scored'; seat: number; points: number }
	| { type: 'drew'; seat: number; count: number }
	| { type: 'discarded'; seat: number; faces: number[] }
	| { type: 'dominance'; seat: number; face: number }
	| { type: 'edict'; seat: number; faces: number[] }
	| { type: 'disgraced'; seat: number; lost: number }
	| { type: 'lord'; seat: number; lord: Lord }
	| { type: 'robbed'; thief: number; victim: number }
	| { type: 'looked'; seat: number; target: number }
	| { type: 'turn'; seat: number }
	| { type: 'supporter'; seat: number }
	| { type: 'uprising'; seat: number; glade: number }
	| { type: 'captain'; seat: number }
	| { type: 'noMatch'; seat: number; glade: number }
	| { type: 'wandered'; seat: number; to: Spot }
	| { type: 'explored'; seat: number; glade: number; item: Item }
	| { type: 'quest'; seat: number; face: number }
	| { type: 'aided'; seat: number; target: number }
	| { type: 'regard'; faction: Faction; standing: Standing }
	| { type: 'damaged'; count: number }
	| { type: 'took'; seat: number; face: number }
	| { type: 'coalition'; seat: number; partner: number }
	| { type: 'forfeit'; seat: number };

export interface PublicView {
	seq: number;
	/** Events ever logged; `events` are the latest of them. */
	logged: number;
	seats: number;
	board: BoardId;
	phase: Phase;
	order: number[];
	waiting: number | null;
	turn: Turn | null;
	glades: GladeView[];
	players: SeatView[];
	marquise: Marquise | null;
	eyrie: Eyrie | null;
	alliance: Alliance | null;
	vagabond: Vagabond | null;
	edict: EdictView[];
	deck: number;
	discard: CardView[];
	available: CardView[];
	items: [Item, number][];
	battle: Battle | null;
	prompts: Prompt[];
	events: Event[];
	winner: number | null;
	outcome: Place[] | null;
}

export interface SeenHand {
	seat: number;
	cards: CardView[];
}

export interface PrivateView {
	seat: number;
	hand: CardView[];
	/** The supporters, for the Alliance (empty for everyone else). */
	supporters: CardView[];
	seen: SeenHand[];
}

export type Action =
	| { type: 'pick'; faction: Faction }
	| { type: 'placeDam'; glade: number }
	| { type: 'placeWorks'; works: Works; glade: number }
	| { type: 'placeEyrie'; glade: number }
	| { type: 'lord'; lord: Lord }
	| { type: 'keepThree'; back: number[] }
	| { type: 'next' }
	| { type: 'craft'; card: number; face: number; glades: number[] }
	| { type: 'activate'; card: number; face: number }
	| { type: 'takeDominance'; card: number; pay: Played }
	| { type: 'grandClaim'; card: number }
	| { type: 'rob'; card: number; target: number }
	| { type: 'exchange'; card: number; target: number }
	| { type: 'tithe'; card: number; glade: number }
	| { type: 'eavesdrop'; card: number; target: number }
	| { type: 'warBurrow'; card: number; glade: number; defender: number }
	| { type: 'bootmaker'; card: number; step: Move }
	| { type: 'discard'; cards: Played[] }
	| { type: 'ambush'; card: Played }
	| { type: 'decline' }
	| { type: 'effects'; cards: number[] }
	| { type: 'losses'; buildings: Building[]; tokens: Token[] }
	| { type: 'mend'; card: Played }
	| { type: 'battle'; glade: number; defender: number }
	| { type: 'march'; moves: Move[] }
	| { type: 'timber'; glades: number[] }
	| { type: 'recruit'; glades: number[] }
	| { type: 'build'; works: Works; glade: number; timber: number[] }
	| { type: 'overtime'; card: Played; glade: number }
	| { type: 'hawk'; card: Played }
	| { type: 'edict'; cards: EdictAdd[] }
	| { type: 'newEyrie'; glade: number }
	| { type: 'edictRecruit'; slot: EdictSlot; glade: number }
	| { type: 'edictMove'; slot: EdictSlot; step: Move }
	| { type: 'edictBattle'; slot: EdictSlot; glade: number; defender: number }
	| { type: 'edictBuild'; slot: EdictSlot; glade: number }
	| { type: 'disgrace'; slot: EdictSlot }
	| { type: 'uprising'; glade: number; supporters: Played[] }
	| { type: 'stir'; glade: number; supporters: Played[] }
	| { type: 'rally'; card: number; face: number | null }
	| { type: 'drill'; card: Played }
	| { type: 'raidMove'; step: Move }
	| { type: 'raidRecruit'; glade: number }
	| { type: 'organise'; glade: number }
	| { type: 'outcry'; card: number; face: number | null }
	| { type: 'noMatch' }
	| { type: 'purge'; cards: Played[] }
	| { type: 'trim'; cards: Played[] }
	| { type: 'character'; character: Character }
	| { type: 'placeVagabond'; forest: number }
	| { type: 'refresh'; items: number[] }
	| { type: 'slink'; to: Spot; allies: Allies | null }
	| { type: 'travel'; to: number; allies: Allies | null }
	| { type: 'allies'; faction: Faction | null }
	| { type: 'explore' }
	| { type: 'aid'; target: number; item: number; card: number; take: Item | null }
	| { type: 'quest'; card: number; draw: boolean }
	| { type: 'strike'; target: number; building: Building | null; token: Token | null }
	| { type: 'repair'; item: number }
	| { type: 'lift'; target: number }
	| { type: 'oddJobs'; card: number }
	| { type: 'lieLow'; items: number[] }
	| { type: 'coalition'; card: number; face: number; partner: number }
	| { type: 'damage'; items: number[]; allies: number }
	| { type: 'capacity'; items: number[] }
	| { type: 'bootwalk'; card: number; to: number; allies: Allies | null };

export type ActionOf<T extends Action['type']> = Extract<Action, { type: T }>;

/** Briarwood has no moves a client makes by itself. */
export function briarwoodAutoMoves(): Action | null {
	return null;
}
