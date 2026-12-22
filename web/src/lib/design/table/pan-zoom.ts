/**
 * Map-space pan & zoom math for boards rendered in an SVG `viewBox`.
 *
 * The camera is expressed relative to the board's fitted `base` view (`scale = 1, tx = 0, ty = 0`):
 * zooming in shrinks the `viewBox` (`base.w / scale`, `base.h / scale`) around the pointer or pinch
 * midpoint, and panning shifts it in board units while clamping so the board can never drift away.
 * Because the SVG `viewBox` itself moves, pixel art stays crisp (`crispAt`), `getScreenCTM()`
 * hit-testing stays exact, and map-anchored FX follow pan and zoom automatically.
 */
import type { View } from '#lib/games/fit.js';

export interface PanZoomState {
	/** Zoom factor relative to the fitted view (`1` = fit all). */
	scale: number;
	/** Horizontal pan offset from the fitted centre, in board units. */
	tx: number;
	/** Vertical pan offset from the fitted centre, in board units. */
	ty: number;
}

export interface PanBounds {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

export const IDENTITY: PanZoomState = { scale: 1, tx: 0, ty: 0 };
export const MIN_SCALE = 1;
export const MAX_SCALE = 4;

/** Extra pan slack beyond the fitted edges (as a fraction of `base`), so edge lots clear controls. */
const EDGE_SLACK = 0.12;

export function clampPan(base: View, cam: PanZoomState, bounds?: PanBounds): PanZoomState {
	const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, cam.scale));
	if (scale <= MIN_SCALE + 1e-3) return IDENTITY;
	const w = base.w / scale;
	const h = base.h / scale;
	let tx: number;
	let ty: number;
	if (bounds) {
		const cx = base.x + (base.w - w) / 2;
		const cy = base.y + (base.h - h) / 2;
		const bw = bounds.x1 - bounds.x0;
		const bh = bounds.y1 - bounds.y0;
		if (w >= bw) {
			tx = bounds.x0 + (bw - w) / 2 - cx;
		} else {
			tx = Math.max(bounds.x0 - cx, Math.min(bounds.x1 - w - cx, cam.tx));
		}
		if (h >= bh) {
			ty = bounds.y0 + (bh - h) / 2 - cy;
		} else {
			ty = Math.max(bounds.y0 - cy, Math.min(bounds.y1 - h - cy, cam.ty));
		}
	} else {
		const maxX = (base.w - w) / 2 + base.w * EDGE_SLACK;
		const maxY = (base.h - h) / 2 + base.h * EDGE_SLACK;
		tx = Math.max(-maxX, Math.min(maxX, cam.tx));
		ty = Math.max(-maxY, Math.min(maxY, cam.ty));
	}
	if (scale === cam.scale && tx === cam.tx && ty === cam.ty) return cam;
	return { scale, tx, ty };
}

/** Applies the camera to the fitted `base` view, returning the active SVG `viewBox`. */
export function applyCamera(base: View, cam: PanZoomState): View {
	if (cam.scale <= MIN_SCALE + 1e-3) return base;
	const w = base.w / cam.scale;
	const h = base.h / cam.scale;
	return {
		x: base.x + (base.w - w) / 2 + cam.tx,
		y: base.y + (base.h - h) / 2 + cam.ty,
		w,
		h
	};
}

/** Pans by `(dx, dy)` screen pixels inside a stage of `box` pixels. */
export function panBy(
	base: View,
	cam: PanZoomState,
	box: { w: number; h: number },
	dx: number,
	dy: number,
	bounds?: PanBounds
): PanZoomState {
	if (!box.w || !box.h || cam.scale <= MIN_SCALE + 1e-3) return IDENTITY;
	const v = applyCamera(base, cam);
	const ux = v.w / box.w;
	const uy = v.h / box.h;
	return clampPan(
		base,
		{
			scale: cam.scale,
			tx: cam.tx - dx * ux,
			ty: cam.ty - dy * uy
		},
		bounds
	);
}

/** Zooms by `factor` around screen pixel `(sx, sy)` inside a stage of `box` pixels. */
export function zoomAtPoint(
	base: View,
	cam: PanZoomState,
	box: { w: number; h: number },
	sx: number,
	sy: number,
	factor: number,
	bounds?: PanBounds
): PanZoomState {
	if (!box.w || !box.h || !Number.isFinite(factor) || factor <= 0) return cam;
	const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, cam.scale * factor));
	if (nextScale <= MIN_SCALE + 1e-3) return IDENTITY;
	const before = applyCamera(base, cam);
	const fx = sx / box.w;
	const fy = sy / box.h;
	const bx = before.x + fx * before.w;
	const by = before.y + fy * before.h;
	const nw = base.w / nextScale;
	const nh = base.h / nextScale;
	const nx = bx - fx * nw;
	const ny = by - fy * nh;
	return clampPan(
		base,
		{
			scale: nextScale,
			tx: nx - (base.x + (base.w - nw) / 2),
			ty: ny - (base.y + (base.h - nh) / 2)
		},
		bounds
	);
}

/**
 * The camera that frames `box` (map units) in the part of a `room`-sized stage left clear above
 * `bottom` pixels (a card over the board's lower part), as close as `MAX_SCALE` allows and never
 * zoomed out to the fit (`FRAME_MIN`): a phone's trade card zooms the town to the lots in the trade.
 */
const FRAME_MIN = 1.25;
export function frameBox(
	base: View,
	box: PanBounds,
	room: { w: number; h: number },
	bottom: number,
	bounds?: PanBounds
): PanZoomState {
	const k = Math.min(room.w / base.w, room.h / base.h);
	const clearH = Math.max(1, room.h - bottom);
	const bw = Math.max(1e-3, box.x1 - box.x0);
	const bh = Math.max(1e-3, box.y1 - box.y0);
	// a little in at least: at the fit the camera can't pan, and the box may be under the card
	const scale = Math.max(FRAME_MIN, Math.min(MAX_SCALE, room.w / (bw * k), clearH / (bh * k)));
	const px = k * scale;
	const w = base.w / scale;
	const h = base.h / scale;
	// the view's corner that puts the box's centre at the middle of the clear part
	const x = (box.x0 + box.x1) / 2 - room.w / 2 / px;
	const y = (box.y0 + box.y1) / 2 - clearH / 2 / px;
	const cam = {
		scale,
		tx: x - (base.x + (base.w - w) / 2),
		ty: y - (base.y + (base.h - h) / 2)
	};
	return clampPan(base, cam, bounds);
}
