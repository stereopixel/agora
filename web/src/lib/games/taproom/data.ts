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

interface GuestDef {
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

/** What a Monastery space gives. */
export const monasteryBonus = (space: number): Bonus => RULES.monastery[space] ?? { type: 'none' };

export function bonusText(b: Bonus): string {
	switch (b.type) {
		case 'none':
			return '';
		case 'card':
			return `${KIND_NAME[b.kind]} card`;
		case 'thalers':
			return `${b.n} Thalers`;
		case 'monk':
			return `Monastery +${b.n}`;
		case 'serviceDenied':
			return 'Send a guest away';
		case 'noble':
			return 'A Noble';
	}
}

/** What a Tavern card does, as its card says it. */
export const STAFF_TEXT: Record<Kind, string> = {
	barback: '+1 Beer when you start serving',
	dishwasher: 'Lifts a die by 1 when placed',
	server: 'One more die that evening',
	table: 'One more table that evening',
	brewer: '+1 Beer for each die on the Brewer'
};

/** The same in a few words, for the shop's narrow rows. */
export const STAFF_BRIEF: Record<Kind, string> = {
	barback: '+1 Beer',
	dishwasher: '+1 lift',
	server: '+1 die',
	table: '+1 table',
	brewer: STAFF_TEXT.brewer
};

/** What a tile does (`base`), what it does improved (`better`), in the same few words. */
export const TILE_TEXT: Record<Tile, { base: string; better: string }> = {
	tables: { base: '3 tables', better: '4 tables every evening' },
	server: { base: 'A die per Server card', better: 'One more die every evening' },
	cashbox: { base: 'Any die pays 1 Thaler', better: 'Any die pays 3 Thalers' },
	monk: { base: 'Each 5 moves 1 space', better: 'Each 5 moves 2 spaces' },
	dishwasher: { base: 'A lift per Dishwasher card', better: 'One more lift every evening' },
	safe: { base: 'Keep 2 Thalers', better: 'Keep 5 Thalers overnight' },
	barrel: { base: 'Any die pours 1 Beer', better: 'Any die pours 2 Beer' },
	brewer: { base: 'Each 1 or 6 brews 1 Beer', better: 'Each 1 or 6 brews 2 Beer' },
	storage: { base: 'Keep 2 Beer', better: 'Keep 5 Beer overnight' }
};

/** The Turn Track: what the Moon gives each evening (T9), and for a choice, why take either. */
export interface Evening {
	turn: number;
	text: string;
	options?: [string, string];
	why?: [string, string];
}
export const TURN_TRACK: Evening[] = [
	{ turn: 1, text: 'A Counter Guest each' },
	{
		turn: 2,
		text: 'A cheap guest or a Barback',
		options: ['A 3-Beer guest', 'A Barback card'],
		why: [
			'On top of your deck: they visit this evening.',
			'On top of your deck: 1 Beer when you serve.'
		]
	},
	{
		turn: 3,
		text: 'An extra die or a Dishwasher',
		options: ['An extra die', 'A Dishwasher card'],
		why: ['This evening only.', 'On top of your deck: lifts a die by 1.']
	},
	{ turn: 4, text: 'A Counter Guest each' },
	{
		turn: 5,
		text: 'A Table or a Brewer',
		options: ['A Table card', 'A Brewer card'],
		why: [
			'On top of your deck: one more guest.',
			'On top of your deck: 1 more Beer for each die on the Brewer.'
		]
	},
	{ turn: 6, text: 'A Counter Guest each' },
	{
		turn: 7,
		text: 'An extra die or a Barback',
		options: ['An extra die', 'A Barback card'],
		why: ['This evening only.', 'On top of your deck: 1 Beer when you serve.']
	},
	{ turn: 8, text: 'Improve any tile for free' }
];
