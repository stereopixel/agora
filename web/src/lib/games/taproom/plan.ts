/**
 * What a Taproom player may do right now, read from the engine's legal moves, and what a die could
 * do on a place (the draft shows that before the engine lists any placing). Pure.
 */
import {
	sameSpace,
	type Action,
	type Die,
	type Kind,
	type PlayerView,
	type Space,
	type SpaceName,
	type Tile
} from '#lib/engine/taproom.js';
import { seatedOf, tileOf } from './data.js';

type Of<T extends Action['type']> = Extract<Action, { type: T }>;

export const ofType = <T extends Action['type']>(legal: readonly Action[], type: T): Of<T>[] =>
	legal.filter((a): a is Of<T> => a.type === type);

/** The spaces `die` may be put on now. */
export const spacesFor = (legal: readonly Action[], die: number): Space[] =>
	ofType(legal, 'place')
		.filter((a) => a.die === die)
		.map((a) => a.space);

export const canPlace = (legal: readonly Action[], die: number, space: Space) =>
	spacesFor(legal, die).some((s) => sameSpace(s, space));

/** Dice not yet on a space. */
export const loose = (p: PlayerView) => p.dice.filter((d) => d.at === null);

/** Dice on the space (any number on a Brewer or Monk). */
export const diceAt = (p: PlayerView, space: Space) =>
	p.dice.filter((d) => d.at !== null && sameSpace(d.at, space));

export const buyable = (legal: readonly Action[]): Kind[] =>
	ofType(legal, 'buy').map((a) => a.kind);

/** Every way to improve `tile`: with no cards returned, or with drawn ones given back (T5.3). */
export const upgradesFor = (legal: readonly Action[], tile: Tile) =>
	ofType(legal, 'upgrade').filter((a) => a.tile === tile);

export const upgradable = (legal: readonly Action[]): Tile[] => [
	...new Set(ofType(legal, 'upgrade').map((a) => a.tile))
];

/** Thalers to improve `tile` with `returns` Tavern cards given back (T5.3), never below 0. */
export function improveCost(tile: Tile, returns: number): number {
	const t = tileOf(tile);
	return Math.max(0, t.cost - (t.discount?.each ?? 0) * returns);
}

/** The places that take dice, besides the tables (T3, T4). */
export const DICE_TILES: Exclude<SpaceName, 'table'>[] = ['cashbox', 'barrel', 'brewer', 'monk'];

/**
 * How many Dishwasher lifts a die of `value` needs on `space` (0: none), or null when it can't go
 * there at all (T3.1, T3.2: a 6 never counts as a 1).
 */
export function liftsFor(p: PlayerView, space: Space, value: number): number | null {
	const upTo = (need: number) => (value <= need ? need - value : null);
	switch (space.type) {
		case 'table': {
			const t = p.tables[space.index];
			const s = t ? seatedOf(t.face) : null;
			return s ? upTo(s.die) : null;
		}
		case 'brewer':
			return value === 1 ? 0 : upTo(6);
		case 'monk':
			return upTo(5);
		default:
			return 0;
	}
}

/** Dishwasher lifts not yet used by the dice on their places. */
export function liftsLeft(p: PlayerView): number {
	const used = p.dice.reduce((n, d) => n + (d.at ? (liftsFor(p, d.at, d.value) ?? 0) : 0), 0);
	return Math.max(0, p.dishCap - used);
}

/** Every place a die of `value` could go this evening, before any is taken: for the draft. */
export function fits(p: PlayerView, value: number): Space[] {
	const all: Space[] = [
		...p.tables.map((_, index): Space => ({ type: 'table', index })),
		...DICE_TILES.map((type): Space => ({ type }))
	];
	return all.filter((s) => {
		const n = liftsFor(p, s, value);
		return n !== null && n <= p.dishCap;
	});
}

/**
 * The die to put on `space` when it is tapped with none in hand: the one that needs the fewest
 * lifts, if every loose die that needs that few shows the same number (else the player picks).
 */
export function dieFor(legal: readonly Action[], p: PlayerView, space: Space): Die | null {
	const can = loose(p)
		.filter((d) => canPlace(legal, d.id, space))
		.map((d) => ({ d, lifts: liftsFor(p, space, d.value) ?? 9 }))
		.sort((a, b) => a.lifts - b.lifts);
	const best = can.filter((c) => c.lifts === can[0]?.lifts);
	return best.length && best.every((c) => c.d.value === best[0].d.value) ? best[0].d : null;
}

/** The order "Collect all" takes dice in: guests, money, beer, and the Monk last, whose bonus may
 * send a guest away (it should have paid by then). */
const ORDER: SpaceName[] = ['table', 'cashbox', 'barrel', 'brewer', 'monk'];

export function nextToCollect(legal: readonly Action[], p: PlayerView): Die | null {
	const can = new Set(ofType(legal, 'remove').map((a) => a.die));
	return (
		p.dice
			.filter((d) => d.at && can.has(d.id))
			.sort((a, b) => ORDER.indexOf(a.at!.type) - ORDER.indexOf(b.at!.type))[0] ?? null
	);
}

/**
 * Tiles with a die still on them that you could improve first, so the die pays more (T5.5: an
 * improvement counts at once). "Collect all" stops for these.
 */
export const worthImproving = (legal: readonly Action[], p: PlayerView): Tile[] => {
	const tables = p.dice.some((d) => d.at?.type === 'table');
	return tables
		? []
		: upgradable(legal).filter((t) =>
				(DICE_TILES as string[]).includes(t)
					? p.dice.some((d) => d.at?.type === (t as SpaceName))
					: false
			);
};

/** The most Thalers and Beer you keep overnight (T8.1). */
export const keeps = (p: PlayerView) => ({
	thalers: p.upgraded[5] ? 5 : 2,
	beer: p.upgraded[8] ? 5 : 2
});

/** What closing now would lose, or null. */
export function spilt(p: PlayerView): { thalers: number; beer: number } | null {
	const k = keeps(p);
	const thalers = Math.max(0, p.thalers - k.thalers);
	const beer = Math.max(0, p.beer - k.beer);
	return thalers || beer ? { thalers, beer } : null;
}
