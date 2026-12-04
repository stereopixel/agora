/**
 * Where a glade's pieces stand, relative to its centre (board units): warriors along the top, one
 * figure per faction with its count, buildings across the middle, tokens along the bottom.
 */
import type { Token } from '#lib/engine/briarwood.js';

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}

const row = (n: number, step: number, y: number, w: number, h: number): Box[] =>
	Array.from({ length: n }, (_, k) => ({ x: (k - (n - 1) / 2) * step, y, w, h }));

const TOKEN_ORDER: Token[] = ['dam', 'unrest', 'timber'];

export function gladeLayout(g: { warriors: number; slots: number; tokens: Token[] }) {
	const kinds = TOKEN_ORDER.filter((t) => g.tokens.includes(t));
	const boxes = row(kinds.length, 56, 68, 46, 36);
	return {
		warriors: row(g.warriors, 64, -46, 58, 58),
		slots: row(g.slots, 58, 21, 52, 50),
		tokens: kinds.map((token, i) => ({
			token,
			box: boxes[i],
			n: g.tokens.filter((t) => t === token).length
		}))
	};
}
