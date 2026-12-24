/**
 * The board's camera, pure: where it looks (`x, y` in board units, a cell is 100) and how large
 * (`z`, screen pixels per unit), inside a box of the stage with some room at the top and bottom
 * covered by what floats there.
 */
import type { Placed } from '#lib/engine/marchwall.js';

export interface Camera {
	x: number;
	y: number;
	z: number;
}

export interface Box {
	w: number;
	h: number;
	top: number;
	bottom: number;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export const ZOOM_MIN = 0.22;
/** Three screen pixels per art pixel (`px.ts`: a tile is 160 art pixels over 100 units). */
export const ZOOM_MAX = 4.8;
/** A tile 160px across, one screen pixel per art pixel: the usual view, at most. */
export const ZOOM_USUAL = 1.6;
/** A tile 150px across: the spots on it are large enough to tap. */
export const ZOOM_SPOTS = 1.5;

/** The final count shows the whole map while a tile is at least 30px across; smaller than that (a
 * phone), it comes to what is being counted, at most this close. */
export const ZOOM_WHOLE = 0.3;
export const ZOOM_COUNT = 0.45;

/** How much to enlarge what must stay readable (followers, numbers) when the board is small. */
export const boost = (z: number, most = 1.6) => Math.min(most, Math.max(1, 0.55 / z));

export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/** The middle of the free part of the box, in screen pixels. */
export const middle = (b: Box): [number, number] => [b.w / 2, b.top + (b.h - b.top - b.bottom) / 2];

export function toScreen(c: Camera, b: Box, x: number, y: number): [number, number] {
	const [mx, my] = middle(b);
	return [mx + (x - c.x) * c.z, my + (y - c.y) * c.z];
}

export function toBoard(c: Camera, b: Box, sx: number, sy: number): [number, number] {
	const [mx, my] = middle(b);
	return [c.x + (sx - mx) / c.z, c.y + (sy - my) / c.z];
}

/** The area, in board units, of some cells. */
export function cellsRect(cells: { x: number; y: number }[]): Rect {
	const xs = cells.map((p) => p.x);
	const ys = cells.map((p) => p.y);
	const x = Math.min(...xs) * 100;
	const y = Math.min(...ys) * 100;
	return { x, y, w: Math.max(...xs) * 100 + 100 - x, h: Math.max(...ys) * 100 + 100 - y };
}

/** A tile's cell and the eight round it: the room a board needs for the next tile. */
export const around = (p: { x: number; y: number }) =>
	[-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: p.x + dx, y: p.y + dy })));

/** All of `rect` in view, never larger than `most`. */
export function fit(rect: Rect, b: Box, most = ZOOM_USUAL): Camera {
	const w = Math.max(1, b.w - 24);
	const h = Math.max(1, b.h - b.top - b.bottom - 24);
	const z = clampZoom(Math.min(most, w / rect.w, h / rect.h));
	return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, z };
}

/** `near`, moved so no more of the empty land beside the map shows than it must. */
export function keepOn(near: Camera, map: Rect, b: Box): Camera {
	const hold = (at: number, from: number, long: number, room: number) => {
		const half = room / near.z / 2;
		return long <= half * 2
			? from + long / 2
			: Math.min(from + long - half, Math.max(from + half, at));
	};
	return {
		z: near.z,
		x: hold(near.x, map.x, map.w, b.w - 24),
		y: hold(near.y, map.y, map.h, b.h - b.top - b.bottom - 24)
	};
}

/** Zooms by `factor`, keeping what is under the screen point where it is. */
export function zoomAt(c: Camera, b: Box, sx: number, sy: number, factor: number): Camera {
	const z = clampZoom(c.z * factor);
	const [x, y] = toBoard(c, b, sx, sy);
	const [mx, my] = middle(b);
	return { x: x - (sx - mx) / z, y: y - (sy - my) / z, z };
}

export const pan = (c: Camera, dx: number, dy: number): Camera => ({
	...c,
	x: c.x - dx / c.z,
	y: c.y - dy / c.z
});

/** Whether the whole tile is in the free part of the box. */
export function inView(c: Camera, b: Box, p: Pick<Placed, 'x' | 'y'>): boolean {
	const [x0, y0] = toScreen(c, b, p.x * 100, p.y * 100);
	const [x1, y1] = toScreen(c, b, p.x * 100 + 100, p.y * 100 + 100);
	return x0 >= 0 && x1 <= b.w && y0 >= b.top && y1 <= b.h - b.bottom;
}

/** The camera near one tile, so the spots on it can be tapped and its neighbours still show. */
export function closeOn(p: Pick<Placed, 'x' | 'y'>, b: Box, now: Camera): Camera {
	const room = Math.min(b.w - 16, b.h - b.top - b.bottom - 16);
	const z = clampZoom(Math.max(now.z, Math.min(ZOOM_SPOTS, room / 150)));
	return { x: p.x * 100 + 50, y: p.y * 100 + 50, z };
}
