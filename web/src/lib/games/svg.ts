/**
 * Shared pure utilities for procedural SVG terrain and responsive game boards:
 * deterministic seeded PRNG, string hashing, clamping, and SVG polygon point formatting.
 */

export interface Pt {
	x: number;
	y: number;
}

/** Deterministic 32-bit PRNG (Mulberry32) yielding floats in `[0, 1)`. */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Deterministic FNV-1a 32-bit string hash for seeding procedural board layouts. */
export function hashStr(s: string): number {
	let h = 2166136261 >>> 0;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

export function clamp(v: number, lo: number, hi: number): number {
	return Math.max(lo, Math.min(hi, v));
}

/** Format a list of points as a compact SVG `points` attribute string. */
export function ptsStr(pts: readonly Pt[]): string {
	return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}
