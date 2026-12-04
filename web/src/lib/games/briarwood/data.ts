/**
 * Briarwood's tables, from the engine (`rules.json`, `maps/*.json`: never retyped here), and
 * the words the table uses for them.
 */
import rulesJson from './rules.json';
import standardJson from './maps/standard.json';
import frostJson from './maps/frost.json';
import type {
	BoardId,
	Character,
	Column,
	Effect,
	Faction,
	Item,
	Lord,
	Standing,
	Suit,
	Works
} from '#lib/engine/briarwood.js';

export type Cost = { suit: Suit } | 'any';
export type CardKind =
	| { type: 'item'; item: Item; points: number }
	| { type: 'persistent'; effect: Effect }
	| { type: 'wrath' }
	| { type: 'ambush' }
	| { type: 'dominance' };

export interface CardDef {
	id: number;
	name: string;
	suit: Suit;
	cost: Cost[];
	kind: CardKind;
	copies: number;
}

export interface Glade {
	index: number;
	x: number;
	y: number;
	/** Printed suit; null on the frost board, where it is dealt (R5.3.1). */
	suit: Suit | null;
	slots: number;
	ruin: boolean;
	neighbours: number[];
	forests: number[];
}
export interface Forest {
	index: number;
	glades: number[];
	neighbours: number[];
	x: number;
	y: number;
}
export interface Board {
	id: BoardId;
	glades: Glade[];
	paths: [number, number][];
	rivers: [number, number][];
	riverDivides: boolean;
	forests: Forest[];
	corners: number[];
}

export interface QuestDef {
	/** The quest's face. */
	id: number;
	name: string;
	suit: Suit;
	items: [Item, Item];
}

export const RULES = rulesJson as unknown as {
	cards: CardDef[];
	quests: QuestDef[];
	/** Aids to move a faction's marker from each space, and the points for reaching the next. */
	aidCost: number[];
	aidPoints: number[];
	allyAidPoints: number;
	worksCost: number[];
	/** Points uncovered by the 1st…6th mill, workshop, lodge. */
	worksPoints: number[][];
	/** Lodges on the board that add a card at Dusk (R6.3.6). */
	lodgeDraws: number[];
	/** Dusk points by eyries on the board − 1 (R7.3.6). */
	eyriePoints: number[];
	eyrieDraws: number[];
	/** Supporters each unrest token costs and points it scores, by the token placed (R8.3.5). */
	unrestCost: number[];
	unrestPoints: number[];
	handLimit: number;
	winPoints: number;
	dominancePoints: number;
};

export const BOARDS: Record<BoardId, Board> = {
	standard: standardJson as unknown as Board,
	frost: frostJson as unknown as Board
};

/** A card by its face; ids are positions in `RULES.cards`. */
export function cardOf(face: number): CardDef | undefined {
	return RULES.cards[face];
}

export const SUITS: Suit[] = ['fox', 'rabbit', 'mouse', 'bird'];
export const SUIT_NAME: Record<Suit, string> = {
	bird: 'Bird',
	fox: 'Fox',
	rabbit: 'Rabbit',
	mouse: 'Mouse'
};

export const FACTION_NAME: Record<Faction, string> = {
	marquise: 'Marquise de Cat',
	eyrie: 'Eyrie Dynasties',
	alliance: 'Woodland Alliance',
	vagabond: 'Vagabond'
};
export const FACTION_SHORT: Record<Faction, string> = {
	marquise: 'Marquise',
	eyrie: 'Eyrie',
	alliance: 'Alliance',
	vagabond: 'Vagabond'
};
export const FACTION_BLURB: Record<Faction, string> = {
	marquise: 'Builds mills, workshops and lodges for points, fed by timber. Three actions a turn.',
	eyrie: 'Scores for eyries every Dusk, but must carry out its Edict or fall into disgrace.',
	alliance:
		'Starts off the board. Scores by stirring unrest, paid with supporter cards; starts slowly.',
	vagabond: 'A lone otter who scores by exploring ruins, quests, aid and crafting. Items pay.'
};
/** Warriors in each faction's box (R5.0); the view's `warriors` counts the supply. */
export const WARRIORS: Record<Faction, number> = {
	marquise: 25,
	eyrie: 20,
	alliance: 10,
	vagabond: 0
};
/** Index of a faction's warriors in `GladeView.warriors`. */
export const WARRIOR_IDX: Partial<Record<Faction, number>> = { marquise: 0, eyrie: 1, alliance: 2 };

/** R8: the Alliance's unrest tokens, dens, and the supporters it can hold with no den out. */
export const UNREST = 10;
export const DENS = 3;
export const SUPPORTERS = 5;

/** A quest by its face. */
export function questOf(face: number): QuestDef | undefined {
	return RULES.quests.find((q) => q.id === face);
}

/** R9.8: what each character starts with, and does. */
export const CHARACTERS: Character[] = ['pickpocket', 'mender', 'warden'];
export const CHARACTER: Record<
	Character,
	{ name: string; items: Item[]; special: string; text: string }
> = {
	pickpocket: {
		name: 'Pickpocket',
		items: ['boots', 'torch', 'kettle', 'sword'],
		special: 'Lift',
		text: 'A torch takes a random card from a player with pieces in your glade.'
	},
	mender: {
		name: 'Mender',
		items: ['boots', 'torch', 'bag', 'hammer'],
		special: 'Odd jobs',
		text: 'A torch takes a card matching your glade, or a Bird card, from the discards.'
	},
	warden: {
		name: 'Warden',
		items: ['boots', 'torch', 'crossbow', 'sword'],
		special: 'Lie low',
		text: 'A torch repairs three items, and your Day ends.'
	}
};
export const STANDING_NAME: Record<Standing, string> = {
	wary: 'Wary',
	friendlyOne: 'Friendly I',
	friendlyTwo: 'Friendly II',
	allied: 'Allied',
	hostile: 'Hostile'
};
/** R9.2.5.I, R9.6.4. */
export const TRACK = 3;
export const ITEM_LIMIT = 6;

export const WORKS: Works[] = ['mill', 'workshop', 'lodge'];
export const WORKS_NAME: Record<Works, string> = {
	mill: 'Mill',
	workshop: 'Workshop',
	lodge: 'Lodge'
};
export const COLUMNS: Column[] = ['recruit', 'move', 'battle', 'build'];
export const COLUMN_NAME: Record<Column, string> = {
	recruit: 'Recruit',
	move: 'Move',
	battle: 'Battle',
	build: 'Build'
};
export const LORDS: Lord[] = ['architect', 'orator', 'marshal', 'tyrant'];
export const LORD_NAME: Record<Lord, string> = {
	architect: 'Architect',
	orator: 'Orator',
	marshal: 'Marshal',
	tyrant: 'Tyrant'
};
/** R7.8: where the Stewards go, and what the lord changes. */
export const LORD_TEXT: Record<Lord, { stewards: [Column, Column]; text: string }> = {
	architect: { stewards: ['recruit', 'move'], text: 'Crafted items score their full points.' },
	orator: { stewards: ['recruit', 'battle'], text: 'Each Recruit places two warriors.' },
	marshal: { stewards: ['move', 'battle'], text: 'Attacking, deals one extra hit.' },
	tyrant: {
		stewards: ['move', 'build'],
		text: 'Removing an enemy building or token in battle scores one more.'
	}
};

export const ITEM_NAME: Record<Item, string> = {
	boots: 'Boots',
	sword: 'Sword',
	crossbow: 'Crossbow',
	hammer: 'Hammer',
	kettle: 'Kettle',
	coins: 'Coins',
	bag: 'Bag',
	torch: 'Torch'
};

/** Item pictures on a 24 grid. */
export const ITEM_ART: Record<Item, string> = {
	boots: 'M8 3h7v10l5 3v4H5v-5l3-2zM5 17h15',
	sword: 'M20 4l-2 6-8 8-4-4 8-8zM8 16l-4 4M5 12l7 7',
	crossbow: 'M4 8c6-7 12-7 16 0M4 8h16M12 3v17M9 20h6',
	hammer: 'M5 8l5-5 6 6-5 5zM11 11l9 9',
	kettle: 'M5 10h12v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 12h2l2-3M8 10a3 4 0 0 1 6 0',
	coins: 'M8 5a5 3 0 1 0 0 6 5 3 0 0 0 0-6zM3 8v8a5 3 0 0 0 10 0V8M16 11a5 3 0 0 1 0 8',
	bag: 'M9 3h6l-2 5h-2zM11 8c-5 3-7 6-7 9s3 4 8 4 8-1 8-4-2-6-7-9',
	torch: 'M12 3c1 3 4 3 4 7a4 4 0 0 1-8 0c0-2 2-2 2-4M9 14h6l-2 7h-2z'
};

/** What each persistent card does (RULES.md R10), in the table's words. */
export const EFFECT_TEXT: Record<Effect, string> = {
	barkArmour: 'In battle, discard it to ignore every rolled hit you take.',
	noQuarter: 'Attacking, you may deal an extra hit; the defender scores 1.',
	grandClaim: 'In Dawn, discard it to score 1 for each glade you rule.',
	tunnellers: 'Defending, discard it to deal an extra hit.',
	rabbitExchange: 'At the start of Dawn you may draw a card; then an enemy you choose draws one.',
	bootmaker: 'At the start of Dusk you may take a move.',
	warBurrow: 'At the start of Day you may start a battle.',
	highwayRobbery: 'Once in Dawn, take a random card from an enemy; they score 1.',
	titheReeve: 'Once in Day, remove one of your warriors from the board to draw a card.',
	eavesdroppers: "Once in Day, look at another player's hand.",
	pathfinders: 'Attacking, ambush cards do nothing to you.'
};

/** "a torch", but "boots". */
const itemPhrase = (i: Item) =>
	i === 'boots' || i === 'coins' ? i : `a ${ITEM_NAME[i].toLowerCase()}`;

/** What a card does, in a sentence. */
export function cardText(d: CardDef): string {
	switch (d.kind.type) {
		case 'item':
			return `Craft it for ${itemPhrase(d.kind.item)} and ${d.kind.points} point${d.kind.points === 1 ? '' : 's'}.`;
		case 'persistent':
			return `Craft it to keep: ${EFFECT_TEXT[d.kind.effect]}`;
		case 'wrath':
			return `Craft it to remove every enemy piece in ${SUIT_NAME[d.suit]} glades.`;
		case 'ambush':
			return d.suit === 'bird'
				? 'Defending in any glade, deal two hits before the roll.'
				: `Defending in a ${SUIT_NAME[d.suit]} glade, deal two hits before the roll.`;
		case 'dominance':
			return `With ${RULES.dominancePoints}+ points, play it: you stop scoring, and win if at the start of a Dawn of yours you rule ${d.suit === 'bird' ? 'two glades in opposite corners' : `three ${SUIT_NAME[d.suit]} glades`}.`;
	}
}

/** A cost in words: "Fox, Fox", "any ×4". */
export function costText(cost: Cost[]): string {
	if (!cost.length) return 'Can’t be crafted';
	return cost.map((c) => (c === 'any' ? 'any' : SUIT_NAME[c.suit])).join(' + ');
}

/** Dusk draws: one, plus each uncovered bonus (R6.6, R7.6.2). */
export function duskDraws(onBoard: number, bonuses: number[]): number {
	return 1 + bonuses.filter((b) => onBoard >= b).length;
}
