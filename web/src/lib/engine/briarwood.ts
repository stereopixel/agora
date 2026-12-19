/** Briarwood views and actions as the engine serializes them (crates/games/briarwood). */
import type { Place } from './index.js';

export type { Place };

export type Suit = 'bird' | 'fox' | 'rabbit' | 'mouse';
export type Faction =
	| 'marquise'
	| 'eyrie'
	| 'alliance'
	| 'cult'
	| 'company'
	| 'corvid'
	| 'duchy'
	| 'vagabond'
	| 'vagabond2';
/** The suits of glades (a card may also be a bird). */
export type GladeSuit = 'fox' | 'rabbit' | 'mouse';
export type Lord = 'architect' | 'orator' | 'marshal' | 'tyrant';
export type Column = 'recruit' | 'move' | 'battle' | 'build';
export type Works = 'mill' | 'workshop' | 'lodge';
export type Building =
	| 'mill'
	| 'workshop'
	| 'lodge'
	| 'eyrie'
	| 'den'
	| 'ruin'
	/** A Lizard Cult garden of the suit it was printed with. */
	| { garden: GladeSuit }
	/** Underground Duchy buildings. */
	| 'citadel'
	| 'market';
export type Token =
	| 'timber'
	| 'dam'
	| 'unrest'
	/** A Riverfolk trade post. */
	| { trade: GladeSuit }
	/** A Duchy tunnel. */
	| 'tunnel'
	/** A Corvid plot token; what it is stays hidden until it is flipped. */
	| 'plot';
export type Plot = 'bomb' | 'snare' | 'extortion' | 'raid';
export type Minister =
	| 'foremole'
	| 'captain'
	| 'marshal'
	| 'brigadier'
	| 'banker'
	| 'mayor'
	| 'duchessOfMud'
	| 'baronOfDirt'
	| 'earlOfStone';
export type Rank = 'squire' | 'noble' | 'lord';
export type Item = 'boots' | 'sword' | 'crossbow' | 'hammer' | 'kettle' | 'coins' | 'bag' | 'torch';
export type BoardId = 'standard' | 'frost' | 'lake' | 'mountain';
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

/** The Mechanical Marquise: off, in place of a human Marquise, or against the players together. */
export type MechMode = 'off' | 'rival' | 'coop';

export interface Config {
	board: BoardId;
	advanced: boolean;
	/** The Riverfolk Expansion: the Cult, the Company, a second Vagabond. */
	riverfolk: boolean;
	mech: MechMode;
	/** The Underworld Expansion: the Duchy, the Corvids, the Lake and Mountain maps. */
	underworld: boolean;
}

export interface CardView {
	card: number;
	/** The card's id in `rules.json` `cards`; null while it is hidden from this seat. */
	face: number | null;
}

export interface GladeView {
	suit: Suit;
	/** Warriors by faction, in the order of {@link Faction}. */
	warriors: Boxes;
	buildings: Building[];
	tokens: Token[];
	ruler: Faction | null;
	/** The plot here, once it is face up. */
	plot: Plot | null;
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

export type Character = 'pickpocket' | 'mender' | 'warden' | 'vagrant' | 'arbiter' | 'scoundrel';
export type Standing = 'wary' | 'friendlyOne' | 'friendlyTwo' | 'allied' | 'hostile';
export type Spot = { glade: number } | { forest: number };
export interface WItem {
	item: Item;
	up: boolean;
	damaged: boolean;
	/** Taken from a ruin. */
	ruin: boolean;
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
	/** Glades the Scoundrel burned, and ones he left and can't re-enter. */
	scorched: number[];
	shunned: number[];
	quests: CardView[];
	done: CardView[];
	questDeck: number;
	/** Who it could join in a coalition now. */
	partners: number[];
}

export interface Cult {
	warriors: number;
	/** The Acolytes box. */
	acolytes: number;
	outcast: GladeSuit | null;
	hated: boolean;
	start: number | null;
	/** Revealed cards already used for a ritual this Day. */
	used: number[];
	scored: GladeSuit[];
	fear: number;
	lostSouls: CardView[];
	revealed: CardView[];
	/** Gardens on the map by glade suit (fox, rabbit, mouse). */
	gardens: [number, number, number];
}

export type Service = 'handCard' | 'riverboats' | 'mercenaries';
export const SERVICES: Service[] = ['handCard', 'riverboats', 'mercenaries'];

/** Warriors by the faction that owns them, in the order of {@link Faction}. */
export type Boxes = [number, number, number, number, number, number, number, number, number];

export interface Company {
	warriors: number;
	payments: Boxes;
	funds: Boxes;
	committed: Boxes;
	/** Fox, rabbit, mouse trade post tracks. */
	tracks: [Boxes, Boxes, Boxes];
	/** Trade posts still on each suit's track. */
	posts: [number, number, number];
	/** What each service costs, in the order of {@link SERVICES}. */
	prices: [number, number, number];
	placed: boolean;
	bought: number;
	boats: boolean;
	hired: boolean;
}

export interface Duchy {
	warriors: number;
	citadels: number;
	markets: number;
	tunnels: number;
	unswayed: Minister[];
	swayed: Minister[];
	/** Crowns left on the faction board: squire, noble, lord. */
	crowns: [number, number, number];
	start: number | null;
	/** Daylight: 0 Assembly, 1 Parliament, 2 Sway. */
	step: number;
	assembly: number;
	used: Minister[];
	brigade: [number, boolean];
	swayedNow: boolean;
	price: number;
}

export interface Corvid {
	warriors: number;
	placed: number;
	mustered: boolean;
	exerted: boolean;
	dead: [number, number][];
	reshuffle: boolean;
	extort: number[];
}

/** One of the Corvids' own plot tokens: where it lies (null: supply) and what it is. */
export interface PlotView {
	/** The slot, which a Scheme names. */
	card: number;
	glade: number | null;
	plot: Plot | null;
}

export type MechStep = 'reveal' | 'battle' | 'move' | 'recruit';

/** The Mechanical Marquise. */
export interface Mech {
	seat: number;
	step: MechStep;
	order: number | null;
	face: number | null;
	fought: number[];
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
	ferried: boolean;
	cleared: boolean;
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
	| { type: 'capacity'; seat: number; count: number }
	| { type: 'trade'; seat: number; count: number }
	| { type: 'loot'; seat: number; glade: number; cards: number[] }
	| { type: 'protector'; seat: number };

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
	/** Hired Riverfolk warriors each side loses with its hits. */
	merc: [number, number];
	/** The Arbiter the defender enlisted. */
	protector: Faction | null;
	/** The Vagrant who forced the battle. */
	instigator: number | null;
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
	| { type: 'explored'; seat: number; glade: number; item: Item | null }
	| { type: 'enlisted'; seat: number }
	| { type: 'instigated'; seat: number; aggressor: number; defender: number }
	| { type: 'scorched'; seat: number; glade: number }
	| { type: 'order'; face: number }
	| { type: 'priced'; seat: number; prices: [number, number, number] }
	| { type: 'exported'; seat: number; face: number }
	| { type: 'bought'; seat: number; service: Service }
	| { type: 'outcast'; suit: GladeSuit; hated: boolean }
	| { type: 'revealed'; seat: number; faces: number[] }
	| { type: 'quest'; seat: number; face: number }
	| { type: 'aided'; seat: number; target: number }
	| { type: 'regard'; faction: Faction; standing: Standing }
	| { type: 'damaged'; count: number }
	| { type: 'took'; seat: number; face: number }
	| { type: 'coalition'; seat: number; partner: number }
	| { type: 'forfeit'; seat: number }
	| { type: 'flipped'; glade: number; plot: Plot }
	| { type: 'exposed'; seat: number; glade: number; hit: boolean }
	| { type: 'swayed'; seat: number; minister: Minister }
	| { type: 'failed'; seat: number; minister: Minister };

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
	vagabond2: Vagabond | null;
	cult: Cult | null;
	company: Company | null;
	duchy: Duchy | null;
	/** The cards the Duchy has revealed this turn. */
	shown: CardView[];
	corvid: Corvid | null;
	/** Plot tokens in the Corvids' supply. */
	plotSupply: number;
	/** The Mountain's paths still closed. */
	closed: [number, number][];
	/** Where the Ferry is on the Lake map. */
	ferry: number | null;
	/** The Company's hand, face up. */
	companyHand: CardView[];
	mech: Mech | null;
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
	/** Optional victory-point target override for short tutorial matches (default: 30). */
	winPoints?: number;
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
	/** The Corvids' own plots (empty for everyone else). */
	plots: PlotView[];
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
	| { type: 'bootwalk'; card: number; to: number; allies: Allies | null }
	| { type: 'loot'; card: number | null }
	| { type: 'instigate'; aggressor: number; defender: number }
	| { type: 'protect'; enlist: boolean }
	| { type: 'scorch' }
	| { type: 'placeCult'; glade: number }
	| { type: 'setOutcast'; suit: GladeSuit }
	| { type: 'crusade'; glade: number; step: Move | null; defender: number | null }
	| { type: 'convert'; glade: number; victim: number }
	| { type: 'sanctify'; glade: number; building: Building }
	| { type: 'reveal'; cards: Played[] }
	| { type: 'ritual'; card: number; ritual: Ritual }
	| { type: 'placeCompany'; glades: number[] }
	| { type: 'setPrices'; prices: [number, number, number] }
	| { type: 'fund'; funds: Faction[]; deed: Deed }
	| { type: 'disrupt'; funds: Faction[] }
	| { type: 'buy'; service: Service; items: number[]; take: number | null }
	| { type: 'placeDuchy'; glade: number }
	| { type: 'raise'; card: Played; glade: number; building: Building }
	| { type: 'burrow' }
	| { type: 'dig'; card: Played; glade: number; warriors: number; remove: number | null }
	| { type: 'minister'; minister: Minister; copy: Minister | null; act: Action | null }
	| { type: 'bank'; cards: Played[] }
	| { type: 'sway'; minister: Minister; cards: Played[] }
	| { type: 'clear'; card: Played; path: [number, number] }
	| { type: 'placeCorvid'; glades: number[] }
	| { type: 'flip'; glade: number; plot: number }
	| { type: 'muster'; card: Played; suit: Suit }
	| { type: 'scheme'; glade: number; plot: number }
	| { type: 'trick'; a: number; b: number }
	| { type: 'expose'; glade: number; card: Played; plot: Plot };

/** What a card the Cult revealed does. */
export type Ritual =
	| { type: 'build'; glade: number }
	| { type: 'recruit'; glade: number }
	| { type: 'score' }
	| { type: 'sacrifice' };

/** What a Company fund pays for. */
export type Deed =
	| { type: 'move'; step: Move }
	| { type: 'battle'; glade: number; defender: number }
	| { type: 'craft'; card: Played; export: boolean }
	| { type: 'draw' }
	| { type: 'recruit'; glade: number }
	| { type: 'post'; glade: number };

export type ActionOf<T extends Action['type']> = Extract<Action, { type: T }>;

/** Briarwood has no moves a client makes by itself. */
export function briarwoodAutoMoves(): Action | null {
	return null;
}
