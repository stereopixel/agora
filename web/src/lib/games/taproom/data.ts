/**
 * Taproom's tables, from the engine (`rules.json`, written by `UPDATE_RULES=1 cargo test -p
 * game_taproom`: never retyped here), and the words the table uses for them.
 */
import rulesJson from './rules.json';
import type { Kind, Tile } from '#lib/engine/taproom.js';
import { KINDS, KIND_NAME } from '#lib/engine/taproom.js';

export type Bonus =
	| { type: 'none' }
	| { type: 'card'; kind: Kind }
	| { type: 'thalers'; n: number }
	| { type: 'monk'; n: number }
	| { type: 'serviceDenied' }
	| { type: 'noble' };

export interface GuestDef {
	cost: number;
	vp: number;
	bonus: Bonus;
	die: number;
	pay: number;
	copies: number;
}

interface Rules {
	guestBase: number;
	noble: { face: number; die: number; pay: number; vp: number };
	regular1: number;
	regular2: number;
	guests: GuestDef[];
	tavern: { kind: Kind; cost: number; vp: number }[];
	tiles: { tile: Tile; cost: number; discount: { kind: Kind; each: number } | null }[];
	monastery: Bonus[];
	monasteryLast: number;
	nobleCosts: number[];
	turns: number;
}

export const RULES = rulesJson as unknown as Rules;

/** What a card on a table asks for and pays. */
export type Seated =
	| { type: 'regular'; die: number; pay: number; vp: number }
	| { type: 'noble'; die: number; pay: number; vp: number }
	| { type: 'guest'; die: number; pay: number; vp: number; cost: number; bonus: Bonus };

/** The card behind a face id, or null for a Tavern card (faces `0..=4`). */
export function seatedOf(face: number): Seated | null {
	if (face === RULES.noble.face) return { type: 'noble', ...pickDpv(RULES.noble) };
	if (face === RULES.regular1) return { type: 'regular', die: 1, pay: 1, vp: 0 };
	if (face === RULES.regular2) return { type: 'regular', die: 2, pay: 2, vp: 0 };
	const g = RULES.guests[face - RULES.guestBase];
	return g
		? { type: 'guest', die: g.die, pay: g.pay, vp: g.vp, cost: g.cost, bonus: g.bonus }
		: null;
}

function pickDpv(n: { die: number; pay: number; vp: number }) {
	return { die: n.die, pay: n.pay, vp: n.vp };
}

export const guestOf = (face: number | null): GuestDef | null =>
	face === null ? null : (RULES.guests[face - RULES.guestBase] ?? null);

export const tavernOf = (kind: Kind) => RULES.tavern[KINDS.indexOf(kind)];
export const tileOf = (tile: Tile) => RULES.tiles.find((t) => t.tile === tile)!;

export function bonusText(b: Bonus): string {
	switch (b.type) {
		case 'none':
			return '';
		case 'card':
			return `${KIND_NAME[b.kind]} card`;
		case 'thalers':
			return `${b.n} Thalers`;
		case 'monk':
			return `Monk +${b.n}`;
		case 'serviceDenied':
			return 'Service Denied';
		case 'noble':
			return 'A Noble';
	}
}

/** Short for a card's corner. */
export function bonusShort(b: Bonus): string {
	switch (b.type) {
		case 'none':
			return '';
		case 'card':
			return KIND_NAME[b.kind];
		case 'thalers':
			return `+${b.n}`;
		case 'monk':
			return `Monk +${b.n}`;
		case 'serviceDenied':
			return 'Denied';
		case 'noble':
			return 'Noble';
	}
}

/** Turn Track: what the Moon gives on each evening (T9). Counter Guest on 1, 4 and 6. */
export const TURN_TRACK: { turn: number; text: string; options?: [string, string] }[] = [
	{ turn: 1, text: 'A Counter Guest' },
	{ turn: 2, text: 'A cheap Guest or a Barback', options: ['A 3-Beer Guest', 'A Barback card'] },
	{ turn: 3, text: 'An extra die or a Dishwasher', options: ['An extra die', 'A Dishwasher card'] },
	{ turn: 4, text: 'A Counter Guest' },
	{ turn: 5, text: 'A Table or a Brewer', options: ['A Table card', 'A Brewer card'] },
	{ turn: 6, text: 'A Counter Guest' },
	{ turn: 7, text: 'An extra die or a Barback', options: ['An extra die', 'A Barback card'] },
	{ turn: 8, text: 'Flip any tile for free' }
];
