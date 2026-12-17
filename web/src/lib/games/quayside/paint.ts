/**
 * The pure geometry `PaintedTown.svelte` draws with: texture repeats, garden lawns, lot pavers and
 * where each prop and its contact shadow stand. Board units throughout (one lot = 1).
 */
import { ART, FOOT, UNIT } from './px.js';
import type { Garden, Stamp } from './town.js';

/** Each seamless texture: its file's pixels (at 1x), and how big one repeat is against that. */
export const TEX = {
	cobble: { px: 512, k: 0.85 },
	canal: { px: 512, k: 1.4 },
	quay: { px: 512, k: 0.55 },
	lot: { px: 576, k: 1 },
	lawn: { px: 512, k: 0.7 },
	brickwall: { px: 512, k: 0.32 },
	quaywall: { px: 512, k: 0.42 }
} as const;
export type Tex = keyof typeof TEX;
export const TEXTURES = Object.keys(TEX) as Tex[];

/** A repeat's side in board units: one web pixel is `UNIT / 2` (two web pixels per art pixel). */
export const side = (t: Tex) => TEX[t].px * (UNIT / 2) * TEX[t].k;

/** A lot's sandstone paver sits this far in from its cell, showing brick joints between. */
export const GAP = 0.035;

/** A lot's paver: its corners inside the lot's cell. */
export const paver = (o: { x: number; y: number }) => ({
	x0: o.x + GAP,
	y0: o.y + GAP,
	x1: o.x + 1 - GAP,
	y1: o.y + 1 - GAP
});

/** A garden's lawn, inset like a paver except where it runs on into the next garden. */
export function lawnOf(g: Garden) {
	const x = g.x + (g.open.w ? 0 : GAP);
	const y = g.y + (g.open.n ? 0 : GAP);
	return {
		x,
		y,
		width: g.x + g.w - (g.open.e ? 0 : GAP) - x,
		height: g.y + g.h - (g.open.s ? 0 : GAP) - y
	};
}

export interface Placed {
	href: string;
	x: number;
	y: number;
	w: number;
	h: number;
	shadow: { cx: number; cy: number; rx: number; ry: number };
}

/** A prop at its town size, feet on its spot, and the soft shadow it stands on. */
export function placed(s: Stamp): Placed | null {
	const p = ART.get(s.id);
	if (!p) return null;
	const w = p.w * UNIT * s.scale;
	const h = p.h * UNIT * s.scale;
	const f = FOOT[s.id] ?? { x: 0.5, y: 1 };
	const rx = Math.max(0.09, w * (s.afloat ? 0.52 : 0.42));
	return {
		href: ART.href(s.id),
		x: s.x - w * f.x,
		y: s.y - h * f.y,
		w,
		h,
		shadow: {
			cx: s.x + w * 0.07,
			cy: s.y - (s.afloat ? h * 0.1 : rx * 0.08),
			rx,
			ry: Math.max(0.035, rx * (s.afloat ? 0.3 : 0.34))
		}
	};
}
