/**
 * What the Eyrie needs to know about its Edict before the engine says no (RULES.md R7.5.2, R7.7):
 * why a card can't be carried out, which cards are left, and what disgrace would cost. Pure, over
 * the public view; the engine's legal moves decide, this only words it.
 */
import type {
	Column,
	EdictAdd,
	EdictSlot,
	EdictView,
	PublicView,
	Suit,
	Turn
} from '#lib/engine/briarwood.js';
import { BOARDS, RULES, SUIT_NAME, cardOf, isWanderer } from './data.js';
import { ruler } from './model.js';

const EYRIES = RULES.eyriePoints.length;

const aGlade = (suit: Suit) => (suit === 'bird' ? 'any glade' : `a ${SUIT_NAME[suit]} glade`);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Why a card of `suit` in `column` can't be carried out as the woods stand; null if it can. */
export function blocked(pub: PublicView, me: number, column: Column, suit: Suit): string | null {
	const s = pub.eyrie;
	if (!s) return null;
	const board = BOARDS[pub.board];
	const any = suit === 'bird';
	const suited = pub.glades.map((g, i) => ({ g, i })).filter(({ g }) => any || g.suit === suit);
	/** R6.2.2: nobody else places pieces in the dam's glade. */
	const open = (i: number) => pub.marquise?.dam !== i;
	const mine = (i: number) => pub.glades[i].warriors[1];
	const where = any ? 'any glade' : `a ${SUIT_NAME[suit]} glade`;
	switch (column) {
		case 'recruit': {
			if (!s.warriors) return 'no warriors left in your supply';
			const ok = suited.some(({ g, i }) => g.buildings.includes('eyrie') && open(i));
			if (ok) return null;
			return any ? 'no eyrie on the board' : `no eyrie in ${where}`;
		}
		case 'move': {
			const ok = suited.some(
				({ g, i }) =>
					mine(i) > 0 &&
					(board.glades[i]?.neighbours ?? []).some(
						(n) => ruler(g) === 'eyrie' || ruler(pub.glades[n]) === 'eyrie'
					)
			);
			return ok ? null : `no warriors of yours can move out of ${where}`;
		}
		case 'battle': {
			const ok = suited.some(({ g, i }) => mine(i) > 0 && enemyIn(pub, me, i, g));
			return ok ? null : `no enemy in ${where} where you have warriors`;
		}
		case 'build': {
			if (s.eyries >= EYRIES) return 'all your eyries are on the board';
			const ok = suited.some(
				({ g, i }) =>
					ruler(g) === 'eyrie' &&
					!g.buildings.includes('eyrie') &&
					(board.glades[i]?.slots ?? 0) > g.buildings.length &&
					open(i)
			);
			if (ok) return null;
			return `no ${any ? '' : `${SUIT_NAME[suit]} `}glade you rule has a free slot and no eyrie`;
		}
	}
}

function enemyIn(pub: PublicView, me: number, i: number, g: PublicView['glades'][number]): boolean {
	const w = pub.vagabond;
	const pawnSeat = pub.players.findIndex((p) => isWanderer(p.faction));
	const pawn = !!w?.place && 'glade' in w.place && w.place.glade === i && w.coalition !== me;
	const cats =
		g.warriors[0] > 0 ||
		g.buildings.some((b) => b === 'mill' || b === 'workshop' || b === 'lodge') ||
		g.tokens.some((t) => t === 'timber' || t === 'dam');
	const hedgehogs = g.warriors[2] > 0 || g.buildings.includes('den') || g.tokens.includes('unrest');
	return cats || hedgehogs || (pawn && pawnSeat !== me);
}

export interface Slot {
	slot: EdictSlot;
	/** "a Steward", "Fox Steel". */
	name: string;
	suit: Suit;
}

function slotOf(pub: PublicView, slot: EdictSlot): Slot {
	if (slot.card === null) return { slot, name: 'a Steward', suit: 'bird' };
	const face = pub.edict.flatMap((c) => c.cards).find((c) => c.card === slot.card)?.face;
	const card = face === null || face === undefined ? undefined : cardOf(face);
	return { slot, name: card?.name ?? 'a card', suit: card?.suit ?? 'bird' };
}

/** The current column's cards still to carry out. */
export function slotsLeft(pub: PublicView): Slot[] {
	return (pub.turn?.todo ?? []).map((s) => slotOf(pub, s));
}

/** "To do: Steward (any glade), Fox Steel (a Fox glade)." */
export function todoLine(pub: PublicView): string {
	return `To do: ${slotsLeft(pub)
		.map((s) => `${s.name.replace(/^a Steward$/, 'Steward')} (${aGlade(s.suit)})`)
		.join(', ')}.`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The first card of the current column that can't be carried out, and why. */
export function stuckLine(pub: PublicView, me: number): string | null {
	for (const s of slotsLeft(pub)) {
		const why = blocked(pub, me, s.slot.column, s.suit);
		if (why) return `${capital(s.name)} can’t ${s.slot.column}: ${why}.`;
	}
	return null;
}

/** An Orator with one warrior left places it and falls (R1.5, R7.7). */
export function recruitShort(pub: PublicView): { need: number; left: number } | null {
	const s = pub.eyrie;
	if (!s) return null;
	const need = s.lord === 'orator' ? 2 : 1;
	return s.warriors < need ? { need, left: s.warriors } : null;
}

/** R7.7.1: a point per Bird card on the Edict, Stewards included; a score stops at 0. */
export function disgraceCost(
	pub: PublicView,
	me: number
): { birds: number; lost: number; text: string } {
	const stewards = pub.edict.reduce((n, c) => n + c.stewards, 0);
	const cards = pub.edict
		.flatMap((c) => c.cards)
		.filter((c) => c.face !== null && cardOf(c.face)?.suit === 'bird').length;
	const birds = stewards + cards;
	const score = pub.players[me]?.score ?? 0;
	const lost = Math.min(birds, score);
	const parts = [
		stewards ? plural(stewards, 'Steward') : '',
		cards ? plural(cards, 'other Bird card') : ''
	].filter(Boolean);
	const of = parts.length ? ` (${parts.join(' and ')} on the Edict)` : '';
	const text = !birds
		? 'No Bird cards on the Edict: no points lost.'
		: lost === birds
			? `Lose ${plural(birds, 'point')}, one per Bird card${of}.`
			: `${plural(birds, 'Bird card')}${of}: ${lost ? `you lose your last ${plural(lost, 'point')}` : 'your score stays at 0'}.`;
	return { birds, lost, text };
}

/**
 * Edict cards that couldn't be carried out as the woods stand: among those being added, and among
 * those already there.
 */
export function atRisk(
	pub: PublicView,
	me: number,
	adding: { column: Column; face: number }[]
): { adding: string[]; placed: string[] } {
	const placed = pub.edict.flatMap((c) => [
		...Array.from({ length: c.stewards }, () => ({ column: c.column, face: null })),
		...c.cards.map((x) => ({ column: c.column, face: x.face }))
	]);
	const why = (list: { column: Column; face: number | null }[]) => [
		...new Set(
			list.flatMap(({ column, face }) => {
				const card = face === null ? undefined : cardOf(face);
				const no = blocked(pub, me, column, card?.suit ?? 'bird');
				return no ? [`${card?.name ?? 'A Steward'} in ${capital(column)}: ${no}.`] : [];
			})
		)
	];
	return { adding: why(adding), placed: why(placed) };
}

/** What the Edict's two layouts (`EdictRows.svelte`, `EdictColumns.svelte`) are given. */
export interface EdictProps {
	edict: EdictView[];
	/** The Eyrie's turn, while it is in its Day. */
	turn?: Turn | null;
	plan?: EdictAdd[];
	/** Tapping a column (to add the picked card to it). */
	oncolumn?: (column: EdictView['column']) => void;
	/** Tapping a planned card (to take it back). */
	onremove?: (card: number) => void;
}

/** The column being carried out (-1 when none is), and whether a card in a column is still to do. */
export const resolvingColumn = (turn: Turn | null | undefined) =>
	turn?.stage.type === 'day' ? turn.column : -1;
export const stillToDo = (
	turn: Turn | null | undefined,
	col: EdictView['column'],
	card: number | null
) => !!turn?.todo.some((s) => s.column === col && s.card === card);
