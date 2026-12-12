/**
 * Fits a board's drawing into a box its background fills, as large as it goes while clear of what
 * floats over that background (status slots, kept updates). Pure.
 */
export interface Spot {
	x: number;
	y: number;
	r: number;
}
/** A part of the board's box something else sits in (CSS pixels from its top left). */
export interface KeepOut {
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface View {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** Where the spare room goes, centred first: 0 = drawing at the start, 1 = at the end. */
const LEAN = [0.5, 0.25, 0.75, 0, 1];
const PLACES = LEAN.flatMap((x) => LEAN.map((y) => [x, y] as const)).sort(
	(a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5)
);

/**
 * The `viewBox` for a background that fills a box of `size` pixels: the drawing as large as it can be
 * drawn, as near the middle as it can sit, with none of `spots` under a `keep` out. The view has
 * the box's shape, so the background reaches every edge.
 */
export function fitView(spots: Spot[], size: { w: number; h: number }, keep: KeepOut[]): View {
	const left = Math.min(...spots.map((p) => p.x - p.r));
	const top = Math.min(...spots.map((p) => p.y - p.r));
	const w = Math.max(...spots.map((p) => p.x + p.r)) - left;
	const h = Math.max(...spots.map((p) => p.y + p.r)) - top;
	if (!size.w || !size.h) return { x: left, y: top, w, h };
	const view = (s: number, [lx, ly]: readonly [number, number]): View => ({
		x: left - (size.w / s - w) * lx,
		y: top - (size.h / s - h) * ly,
		w: size.w / s,
		h: size.h / s
	});
	const clear = (s: number, v: View) =>
		spots.every((p) => {
			const x = (p.x - v.x) * s;
			const y = (p.y - v.y) * s;
			return keep.every((k) => {
				const dx = x - Math.max(k.x, Math.min(x, k.x + k.w));
				const dy = y - Math.max(k.y, Math.min(y, k.y + k.h));
				return Math.hypot(dx, dy) >= p.r * s;
			});
		});
	const symmetric = keep.every((k) => Math.abs(k.x + k.w / 2 - size.w / 2) <= 4);
	const places = symmetric ? PLACES.filter(([lx]) => lx === 0.5) : PLACES;
	const at = (s: number) => places.map((p) => view(s, p)).find((v) => clear(s, v));
	const most = Math.min(size.w / w, size.h / h);
	const whole = at(most);
	if (whole) return whole;
	let lo = 0;
	let hi = most;
	let best = view(most * 0.5, PLACES[0]);
	for (let i = 0; i < 18; i++) {
		const mid = (lo + hi) / 2;
		const v = at(mid);
		if (v) {
			lo = mid;
			best = v;
		} else hi = mid;
	}
	return best;
}

/**
 * Usable stage aspect ratio (`width / usableHeight`) after subtracting top and bottom `KeepOut`
 * overlays, so responsive SVG boards can pick topology and proportions to fill the stage cleanly.
 */
export function usableAspect(
	sea: { w: number; h: number; keep: KeepOut[] } | null | undefined,
	fallback = 1.42
): number {
	if (!sea || sea.w <= 0 || sea.h <= 0) return fallback;
	let top = 0;
	let bottom = sea.h;
	for (const k of sea.keep) {
		if (k.y + k.h < sea.h * 0.4) top = Math.max(top, k.y + k.h);
		else if (k.y > sea.h * 0.6) bottom = Math.min(bottom, k.y);
	}
	const uh = Math.max(120, bottom - top);
	return sea.w / uh;
}
