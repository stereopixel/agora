/**
 * Colossi's buildings, monuments and numbers (`rules.json`, written by the engine's own test), and
 * the small questions the table asks about a city. Pure.
 */
import type {
	CityView,
	Discipline,
	Effect,
	Family,
	GoodSet,
	PublicView
} from '#lib/engine/colossi.js';
import rules from './rules.json' with { type: 'json' };

export interface Building {
	name: string;
	age: number;
	family: Family;
	/** Coins to the bank, then goods. */
	coins: number;
	cost: number[];
	/** Free if this one stands in your city. */
	after: string | null;
	effects: Effect[];
	/** One copy from each of these player counts up. */
	from: number[];
}
export interface Stage {
	cost: number[];
	effects: Effect[];
}
export interface Monument {
	id: string;
	name: string;
	city: string;
	good: number;
	/** Day, then night. */
	sides: [Stage[], Stage[]];
}

export const RULES = rules as unknown as {
	buildings: Building[];
	monuments: Monument[];
	/** Guilds in play, for 3 to 7 players. */
	guilds: number[];
	startCoins: number;
	picks: number;
	sale: number;
	/** What a conflict won scores, by age. */
	victory: number[];
	defeat: number;
};

export const GOODS = ['cedar', 'granite', 'copper', 'salt', 'dye', 'faience', 'incense'] as const;
export type Good = (typeof GOODS)[number];
/** Goods below this are raw materials. */
export const RAW_GOODS = 4;
export const ALL_RAW: GoodSet = 0b0001111;
export const ALL_CRAFT: GoodSet = 0b1110000;
export const DISCIPLINES: readonly Discipline[] = ['stars', 'numbers', 'healing'];

/** In the order a city lists them. */
export const FAMILIES: readonly Family[] = [
	'raw',
	'craft',
	'trade',
	'civic',
	'war',
	'learning',
	'guild'
];
export const FAMILY_NAMES: Record<Family, string> = {
	raw: 'Raw material',
	craft: 'Craft',
	civic: 'Civic',
	trade: 'Trade',
	war: 'War',
	learning: 'Learning',
	guild: 'Guild'
};
export const AGES = ['First age', 'Second age', 'Third age'] as const;

export const building = (id: number) => RULES.buildings[id];
export const monument = (c: CityView) => RULES.monuments[c.monument];
/** The stages of the side in play; none before it is known. */
export const board = (c: CityView): Stage[] =>
	c.side === null ? [] : RULES.monuments[c.monument].sides[c.side];

/** A building's file name: "Founder's Tomb" is `founders-tomb`. */
export const slug = (name: string) =>
	name
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z]+/g, '-');

/** The single goods of a set. */
export const goodsIn = (set: GoodSet): Good[] => GOODS.filter((_, i) => set & (1 << i));

/** The building this one makes free later. */
export const leadsTo = (name: string) =>
	RULES.buildings.find((b) => b.after === name)?.name ?? null;

/** Who sits on your left (first and third ages: your hand goes there) and on your right. */
export const leftOf = (seat: number, seats: number) => (seat + 1) % seats;
export const rightOf = (seat: number, seats: number) => (seat + seats - 1) % seats;
/** Everyone who is neither you nor a neighbour, from your left round the table. */
export const beyond = (seat: number, seats: number) =>
	Array.from({ length: Math.max(0, seats - 3) }, (_, i) => (seat + 2 + i) % seats);
/** Which way hands go in an age. */
export const passesLeft = (age: number) => age !== 2;

/** What stands in a city that isn't told by its goods, by family. */
export const standing = (c: CityView): number[] =>
	c.built
		.filter((id) => !['raw', 'craft'].includes(building(id).family))
		.sort((a, b) => FAMILIES.indexOf(building(a).family) - FAMILIES.indexOf(building(b).family));

/** What goes on once it stands: coins paid out as it was built are gone, so a city doesn't repeat them. */
export const lastingOf = (effects: readonly Effect[]): Effect[] =>
	effects.flatMap((e): Effect[] => {
		if (e.type === 'coins') return [];
		if (e.type !== 'per') return [e];
		return e.points ? [{ ...e, coins: 0 }] : [];
	});

/** The goods the neighbour on `side` sells you for 1. */
export function cheapFrom(c: CityView, side: 'left' | 'right'): GoodSet {
	const effects = [
		...c.built.flatMap((id) => building(id).effects),
		...board(c)
			.slice(0, c.stages)
			.flatMap((s) => s.effects)
	];
	return effects.reduce(
		(set, e) =>
			e.type === 'discount' && (e.side === side || e.side === 'both') ? set | e.goods : set,
		0
	);
}

/** What a city makes and never sells: from trade buildings and monument stages. */
export function ownOnly(c: CityView): GoodSet[] {
	const rest = [...c.sells];
	return c.makes.filter((u) => {
		const at = rest.indexOf(u);
		if (at < 0) return true;
		rest.splice(at, 1);
		return false;
	});
}

/** The cards somebody holds now (their number is public). */
export const handSize = (pub: PublicView) => (pub.phase === 'pick' ? 7 - pub.pick : 0);
