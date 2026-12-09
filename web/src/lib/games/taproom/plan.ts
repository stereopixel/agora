/**
 * What a Taproom player may do right now, read from the engine's legal moves (never worked out
 * a second time here). Pure.
 */
import type { Action, Kind, PlayerView, Space, Tile } from '#lib/engine/taproom.js';
import { sameSpace } from '#lib/engine/taproom.js';

type Of<T extends Action['type']> = Extract<Action, { type: T }>;

export const ofType = <T extends Action['type']>(legal: Action[], type: T): Of<T>[] =>
	legal.filter((a): a is Of<T> => a.type === type);

/** The spaces `die` may be put on now. */
export function spacesFor(legal: Action[], die: number): Space[] {
	return ofType(legal, 'place')
		.filter((a) => a.die === die)
		.map((a) => a.space);
}

export const canPlace = (legal: Action[], die: number, space: Space) =>
	spacesFor(legal, die).some((s) => sameSpace(s, space));

export const canRemove = (legal: Action[], die: number) =>
	ofType(legal, 'remove').some((a) => a.die === die);

/** Dice not yet on a space. */
export const loose = (p: PlayerView) => p.dice.filter((d) => d.at === null);

/** Dice on the space (a stack of Nobles or any number on a Brewer or Monk). */
export const diceAt = (p: PlayerView, space: Space) =>
	p.dice.filter((d) => d.at !== null && sameSpace(d.at, space));

export const buyable = (legal: Action[]): Kind[] => ofType(legal, 'buy').map((a) => a.kind);

/** Every way to flip `tile`: with no cards returned, or with the drawn ones (T5.3). */
export const upgradesFor = (legal: Action[], tile: Tile) =>
	ofType(legal, 'upgrade').filter((a) => a.tile === tile);

export const upgradable = (legal: Action[]): Tile[] => [
	...new Set(ofType(legal, 'upgrade').map((a) => a.tile))
];

/** What it takes to be allowed: why an action is out of reach, in a few words. */
export function whyNot(have: number, need: number, what: string): string | null {
	return have >= need ? null : `Need ${need - have} more ${what}`;
}
