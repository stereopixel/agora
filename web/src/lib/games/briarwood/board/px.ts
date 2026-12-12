/**
 * Glade piece layout & sprite name mapping for Briarwood's composable SVG/WebP board.
 * Board units stay uniform everywhere (a glade's radius is `R`): one art unit is `R / rPx`.
 * Where buildings, warriors, tokens, and plaques stand in a glade comes from `px-layout.json`.
 * Pure.
 */
import type { Token } from '#lib/engine/briarwood.js';
import { R } from '../board.logic.js';
import { tokenKind, type Board, type TokenKind } from '../data.js';
import { ART, SPRITES } from '../px.js';
import LAYOUT from './px-layout.json';

/** Board units in one logical sprite pixel. */
export const PX_UNIT = R / LAYOUT.rPx;

const at = ([x, y]: number[]) => ({ x: x * PX_UNIT, y: y * PX_UNIT });
const TOKEN_ORDER: TokenKind[] = ['dam', 'unrest', 'timber', 'trade', 'tunnel', 'plot'];

/** Where a glade's pieces stand, from its centre in board units (feet for figures). */
export function pxGladeLayout(g: { warriors: number; slots: number; tokens: Token[] }) {
	const slots = (LAYOUT.slots as Record<string, number[][]>)[String(g.slots)] ?? [];
	const kinds = TOKEN_ORDER.filter((t) => g.tokens.some((x) => tokenKind(x) === t));
	const w = LAYOUT.warriors;
	return {
		/** A building's feet: its slot's centre, a little down. */
		slots: slots.map(([x, y]) => at([x, y + LAYOUT.buildingFoot])),
		warriors: Array.from({ length: g.warriors }, (_, k) =>
			at([(k - (g.warriors - 1) / 2) * w.step, w.y])
		),
		tokens: kinds.map((token, i) => ({
			token,
			at: at(LAYOUT.tokens[i % LAYOUT.tokens.length]),
			n: g.tokens.filter((t) => tokenKind(t) === token).length
		}))
	};
}

/** The sprite id drawn for each of the board's pieces (the engine's and the map's names). */
const PIECE_PX: Record<string, string> = {
	'warrior-cat': 'cat',
	'warrior-eagle': 'eagle',
	'warrior-hedgehog': 'hedgehog',
	'pawn-otter': 'otter',
	'warrior-lizard': 'lizard',
	'warrior-otter': 'trader',
	'warrior-mole': 'mole',
	'warrior-crow': 'crow',
	garden: 'garden',
	trade: 'trade',
	citadel: 'citadel',
	market: 'market',
	tunnel: 'tunnel',
	plot: 'plot',
	rubble: 'rubble',
	tower: 'tower',
	ferry: 'ferry',
	mill: 'sawmill',
	workshop: 'workshop',
	lodge: 'lodge',
	eyrie: 'roost',
	den: 'den',
	ruin: 'ruin',
	timber: 'timber',
	dam: 'dam',
	unrest: 'unrest'
};

/** The sprite id for a board piece (`mill` → `sawmill`); a sprite's own id is kept. */
export const pxIdOf = (piece: string) => PIECE_PX[piece] ?? piece;

/** The middle of the curved path from glade `a` to `b` (where Mountain rubble lies). */
export function pathMid(
	pathMids: Map<string, { x: number; y: number }>,
	board: Board,
	a: number,
	b: number
) {
	const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
	const hit = pathMids.get(key);
	if (hit) return hit;
	const [p, q] = [board.glades[a], board.glades[b]];
	return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

/** Where a clearing's wooden suit plaque stands, from its centre in board units (`px-layout.json`). */
export function pxPlaque(suit: string) {
	const id = `plaque-${suit}`;
	const s = SPRITES[id];
	if (!s) return null;
	const [dx, dy] = LAYOUT.plaque;
	return {
		src: ART.href(id),
		x: dx * PX_UNIT - (s.w * PX_UNIT) / 2,
		y: dy * PX_UNIT - s.h * PX_UNIT,
		w: s.w * PX_UNIT,
		h: s.h * PX_UNIT
	};
}
