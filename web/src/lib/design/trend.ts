/**
 * The arithmetic of `TrendChart.svelte`: round axis ticks, and the end labels moved apart so none
 * covers another.
 */

/** Ticks from 0 up past `max`: 3 to 5 round steps (1, 2 or 5 times a power of ten). */
export function niceTicks(max: number, want = 4): number[] {
	return niceRange(0, max, want);
}

/**
 * Round ticks covering [lo, hi]: from a round step at or under `lo` up past `hi`. A chart fitted
 * to its lines (zoomed in) uses this; one from zero uses `niceTicks`.
 */
export function niceRange(lo: number, hi: number, want = 4): number[] {
	if (!(hi > lo)) return hi > 0 ? niceRange(0, hi, want) : [Math.min(0, lo)];
	const raw = (hi - lo) / want;
	const pow = 10 ** Math.floor(Math.log10(raw));
	// 2.5 only where it is a whole number: points don't come in halves
	const steps = pow >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
	const step = steps.map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
	const ticks: number[] = [];
	for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step)
		ticks.push(Math.round(v * 1e6) / 1e6);
	return ticks;
}

/** Which of `n` labels along `width` px to write, each needing `gap`: every k-th, and the last. */
export function spacedLabels(n: number, width: number, gap: number): number[] {
	const every = Math.max(1, Math.ceil(((n - 1) * gap) / Math.max(1, width)));
	const last = n - 1;
	// the last always shows; one too near it makes way
	return [...Array(n).keys()].filter((i) => i === last || (i % every === 0 && last - i >= every));
}

/**
 * Label positions near `wanted` (pixels, any order), each at least `gap` from the next, kept
 * within [lo, hi] when they fit. Returns them in the order given.
 */
export function spreadLabels(wanted: number[], gap: number, lo: number, hi: number): number[] {
	const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
	const at = order.map((o) => Math.min(hi, Math.max(lo, o.y)));
	// push down from the top, then back up from the bottom
	for (let k = 1; k < at.length; k++) at[k] = Math.max(at[k], at[k - 1] + gap);
	if (at.length && at[at.length - 1] > hi) {
		at[at.length - 1] = hi;
		for (let k = at.length - 2; k >= 0; k--) at[k] = Math.min(at[k], at[k + 1] - gap);
	}
	const out = new Array<number>(wanted.length);
	order.forEach((o, k) => (out[o.i] = at[k]));
	return out;
}
