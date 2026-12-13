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

export const IDENTITY: PanZoomState = { scale: 1, tx: 0, ty: 0 };
export const MIN_SCALE = 1;
export const MAX_SCALE = 4;

/** Extra pan slack beyond the fitted edges (as a fraction of `base`), so edge lots clear controls. */
const EDGE_SLACK = 0.12;

export function clampPan(base: View, cam: PanZoomState): PanZoomState {
	const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, cam.scale));
	if (scale <= MIN_SCALE + 1e-3) return IDENTITY;
	const w = base.w / scale;
	const h = base.h / scale;
	const maxX = (base.w - w) / 2 + base.w * EDGE_SLACK;
	const maxY = (base.h - h) / 2 + base.h * EDGE_SLACK;
	const tx = Math.max(-maxX, Math.min(maxX, cam.tx));
	const ty = Math.max(-maxY, Math.min(maxY, cam.ty));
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
	dy: number
): PanZoomState {
	if (!box.w || !box.h || cam.scale <= MIN_SCALE + 1e-3) return IDENTITY;
	const v = applyCamera(base, cam);
	const ux = v.w / box.w;
	const uy = v.h / box.h;
	return clampPan(base, {
		scale: cam.scale,
		tx: cam.tx - dx * ux,
		ty: cam.ty - dy * uy
	});
}

/** Zooms by `factor` around screen pixel `(sx, sy)` inside a stage of `box` pixels. */
export function zoomAtPoint(
	base: View,
	cam: PanZoomState,
	box: { w: number; h: number },
	sx: number,
	sy: number,
	factor: number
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
	return clampPan(base, {
		scale: nextScale,
		tx: nx - (base.x + (base.w - nw) / 2),
		ty: ny - (base.y + (base.h - nh) / 2)
	});
}
