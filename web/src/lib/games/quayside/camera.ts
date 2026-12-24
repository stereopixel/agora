/** Where a phone's camera looks on the town. Pure. */
import { IDENTITY, MAX_SCALE, type PanZoomState } from '#lib/design/table/pan-zoom.js';
import type { PanBounds } from '#lib/design/table/pan-zoom.js';
import type { View } from '../fit.js';
import { framing, TOWN_PORTRAIT, type TownLayout } from './town.js';

export interface FocusCtx {
	town: TownLayout;
	/** The board anchors a story's step is about, while one is told. */
	step: readonly string[] | null;
	/** What a tutorial step points at. */
	tutorial: string | null;
	/** The lots of the trade in hand, and the height of the panel over the town's lower part. */
	trade: readonly number[];
	under: number;
}

/**
 * The lots that matter now, framed: the story's first, then the tutorial's, then the trade's. A
 * story's step keeps the town around it in view; the others frame their lots closely.
 */
export function focusOf({ town, step, tutorial, trade, under }: FocusCtx) {
	if (step) {
		return framing(town, lotsOf(step), 1.8, 8);
	}
	const lesson = /^lot:(\d+)$/.exec(tutorial ?? '')?.[1];
	return framing(town, lesson === undefined ? trade : [Number(lesson)], 0.7, under + 8);
}

/** The lots of a story's step. */
const lotsOf = (focus: readonly string[]) =>
	focus.flatMap((a) => /data-lot="(\d+)"/.exec(a)?.[1] ?? []).map(Number);

/** What a phone shows while a player's year pays: every lot that pays, at once. */
export const payBox = (town: TownLayout, focus: readonly string[]): PanBounds | null =>
	framing(town, lotsOf(focus), 0.7, 0)?.box ?? null;

/** Screen pixels per lot with `box` whole in the room, never closer than the town opens. */
export function boxZoom(town: TownLayout, box: PanBounds, room: { w: number; h: number }): number {
	return Math.min(
		room.w / (box.x1 - box.x0),
		room.h / (box.y1 - box.y0),
		room.w / (town.core.x1 - town.core.x0)
	);
}

/** The view that shows `box` whole, as near its middle as the painted town allows. */
export function boxView(town: TownLayout, box: PanBounds, room: { w: number; h: number }): View {
	const k = boxZoom(town, box, room);
	const along = (mid: number, size: number, whole: number) =>
		size >= whole ? (whole - size) / 2 : Math.max(0, Math.min(whole - size, mid - size / 2));
	const [w, h] = [room.w / k, room.h / k];
	return {
		x: along((box.x0 + box.x1) / 2, w, town.width),
		y: along((box.y0 + box.y1) / 2, h, town.height),
		w,
		h
	};
}

/** Between two views, `t` of the way. */
export function between(a: View, b: View, t: number): View {
	const at = (p: number, q: number) => p + (q - p) * t;
	return { x: at(a.x, b.x), y: at(a.y, b.y), w: at(a.w, b.w), h: at(a.h, b.h) };
}

/** A portrait town opens on its built-up core, as wide as the screen. */
export function openingView(base: View): PanZoomState {
	const core = TOWN_PORTRAIT.core.x1 - TOWN_PORTRAIT.core.x0;
	return { scale: Math.max(1, Math.min(MAX_SCALE, base.w / core)), tx: 0, ty: 0 };
}

export { IDENTITY };
