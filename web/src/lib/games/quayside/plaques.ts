/**
 * Where a payout's plaques sit on the town: each on its own business, none over another. They are
 * sized in lots but never too small to read, so on a phone's whole town a plaque can be wider than
 * its lot and then makes way for its neighbours. Pure, in board units.
 */
import { marksShort } from '#lib/engine/quayside.js';
import type { Pay } from './payout.js';
import { lotAnchor } from './px.js';

interface Pt {
	x: number;
	y: number;
}
export interface Plaque extends Pt {
	label: string;
	w: number;
	h: number;
	font: number;
}

/** The smallest a plaque's figures are drawn, in screen pixels. */
const MIN_PX = 11.5;
/** Between two plaques, as a share of the figures' size. */
const APART = 0.2;
/** Where the plaque's middle sits on its lot: over the top edge, so the shop still shows. */
const UP = 0.16;

/** Ways to make way, nearest first, in plaque sizes. */
const SHIFTS = [-1.5, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.5]
	.flatMap((x, _, all) => all.map((y) => ({ x, y })))
	.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

const over = (a: Plaque, b: Plaque) => {
	const gap = APART * Math.max(a.font, b.font);
	return (
		Math.max(0, (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x)) *
		Math.max(0, (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y))
	);
};

/** @param zoom screen pixels per lot, once the camera rests */
export function plaquesFor(pays: readonly Pay[], lotAt: readonly Pt[], zoom: number): Plaque[] {
	const out: Plaque[] = [];
	for (const p of pays) {
		const label = `+${marksShort(p.income)}`;
		const font = Math.max(p.lots.length > 1 ? 0.4 : 0.34, MIN_PX / zoom);
		const size = { label, font, w: font * (label.length * 0.62 + 0.8), h: font * 1.55 };
		const middle = lotAnchor(p.lots, lotAt);
		const on = p.lots
			.map((l) => ({ x: lotAt[l].x + 0.5, y: lotAt[l].y + UP }))
			.sort(
				(a, b) =>
					Math.hypot(a.x - middle.x, a.y + 0.5 - UP - middle.y) -
					Math.hypot(b.x - middle.x, b.y + 0.5 - UP - middle.y)
			);
		let best: Plaque | null = null;
		let least = Infinity;
		search: for (const s of SHIFTS)
			for (const o of on) {
				const at = { ...size, x: o.x + s.x * size.w, y: o.y + s.y * size.h };
				const cost = out.reduce((sum, q) => sum + over(at, q), 0);
				if (cost < least) {
					least = cost;
					best = at;
				}
				if (cost === 0) break search;
			}
		out.push(best!);
	}
	return out;
}
