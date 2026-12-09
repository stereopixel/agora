/**
 * The painted map (M16, `art/briarwood/px/map.py`): a board drawn as one pixel scene, with pieces
 * stood on it at one pixel size. Where a map has a painted scene, the board takes the scene's
 * positions (the map spread by its `spread`, unstretched) instead of `shape.ts`'s, so pieces land
 * on the painted clearings and slot pads; the room round it is filled with a woods tile. Board
 * units stay as everywhere else (a glade's radius is `R`): one art pixel is `R / rPx` units.
 * Where things stand in a glade comes from `px-layout.json`, which the painter reads too. Pure.
 */
import type { BoardId, Token } from '#lib/engine/briarwood.js';
import { R } from '../board.logic.js';
import { tokenKind, type Board, type TokenKind } from '../data.js';
import { PX, SPRITES } from '../px.js';
import LAYOUT from './px-layout.json';

/** Board units in one art pixel. */
export const PX_UNIT = R / LAYOUT.rPx;

export interface Transform {
	/** The suit marks are painted in (fixed suits); otherwise the table draws them. */
	suits: boolean;
	/** Each path's painted midpoint in scene pixels, `[a, b, x, y]` (paths bend). */
	mids?: [number, number, number, number][];
	cx: number;
	cy: number;
	spread: number;
	k: number;
	x0: number;
	y0: number;
	w: number;
	h: number;
}
export interface PxMap {
	src: string;
	/** The seamless woods round the scene, in the map's own season. */
	tile: { src: string; size: number };
	/** The scene's box in board units. */
	w: number;
	h: number;
	transform: Transform;
}

/** The painted scene for a map, or null where it has none yet. */
export function pxMap(id: BoardId): PxMap {
	const s = SPRITES[`map-${id}`] as (typeof SPRITES)[string] & { transform?: Transform };
	if (!s?.transform) throw new Error(`no painted map for ${id}: run \`just px briarwood\``);
	const t = SPRITES[`woods-tile-${id}`] ?? SPRITES['woods-tile-standard'];
	return {
		src: `${PX}/map-${id}.png`,
		tile: {
			src: `${PX}/woods-tile-${SPRITES[`woods-tile-${id}`] ? id : 'standard'}.png`,
			size: t.w * PX_UNIT
		},
		w: s.w * PX_UNIT,
		h: s.h * PX_UNIT,
		transform: s.transform
	};
}

/** A map point where the painter put it, in board units (the scene's top left is 0, 0). */
export function toScene(t: Transform, p: { x: number; y: number }) {
	return {
		x: ((p.x - t.cx) * t.spread * t.k - t.x0) * PX_UNIT,
		y: ((p.y - t.cy) * t.spread * t.k - t.y0) * PX_UNIT
	};
}

/** The board with its glades and forests where the scene has them. */
export function pxBoard(board: Board, map: PxMap): Board {
	const move = <T extends { x: number; y: number }>(p: T): T => ({
		...p,
		...toScene(map.transform, p)
	});
	return { ...board, glades: board.glades.map(move), forests: board.forests.map(move) };
}

const at = ([x, y]: number[]) => ({ x: x * PX_UNIT, y: y * PX_UNIT });
const TOKEN_ORDER: TokenKind[] = ['dam', 'unrest', 'timber', 'trade', 'tunnel', 'plot'];

/** Where a glade's pieces stand on the scene, from its centre in board units (feet for figures). */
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

/** The pixel sprite drawn for each of the board's pieces (the engine's and the map's names). */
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

/** The middle of the path from glade `a` to `b` as painted (where rubble lies across a closed one). */
export function pathMid(map: PxMap, board: Board, a: number, b: number) {
	const m = map.transform.mids?.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
	if (m) return { x: m[2] * PX_UNIT, y: m[3] * PX_UNIT };
	const [p, q] = [board.glades[a], board.glades[b]];
	return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

/** Where a clearing's suit plaque stands, from its centre in board units (`px-layout.json`). */
export function pxPlaque(suit: string) {
	const s = SPRITES[`plaque-${suit}`];
	if (!s) return null;
	const [dx, dy] = LAYOUT.plaque;
	return {
		src: `${PX}/plaque-${suit}.png`,
		x: dx * PX_UNIT - (s.w * PX_UNIT) / 2,
		y: dy * PX_UNIT - s.h * PX_UNIT,
		w: s.w * PX_UNIT,
		h: s.h * PX_UNIT
	};
}
