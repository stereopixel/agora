/**
 * Where a room's secrets and ids come from: the browser's random source, or, for a practice table
 * opened with a seed, a repeatable stream, so the same deal and the same bots come up again.
 * A seeded room hides nothing: it is only ever honoured where every seat is this browser's.
 */
import { randomBytes } from './bytes.js';

/** `n` bytes for the use named `label`; seeded, a label always gives the same bytes. */
export type Dice = (label: string, n: number) => Uint8Array;

/** A 32-bit hash of a string (FNV-1a), one per starting `salt`. */
function hash(s: string, salt: number): number {
	let h = 0x811c9dc5 ^ salt;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
	return h >>> 0;
}

/** A repeatable stream of numbers in [0, 1) (sfc32). Not for secrets. */
export function stream(seed: string): () => number {
	let [a, b, c, d] = [1, 2, 3, 4].map((salt) => hash(seed, salt));
	const next = () => {
		const t = (((a + b) | 0) + d) | 0;
		d = (d + 1) | 0;
		a = b ^ (b >>> 9);
		b = (c + (c << 3)) | 0;
		c = (((c << 21) | (c >>> 11)) + t) | 0;
		return (t >>> 0) / 4294967296;
	};
	for (let i = 0; i < 12; i++) next();
	return next;
}

export function diceFor(opts: { practice?: boolean; seed?: string }): Dice {
	if (!opts.practice || !opts.seed) return (_, n) => randomBytes(n);
	return (label, n) => {
		const next = stream(`${opts.seed}\n${label}`);
		return Uint8Array.from({ length: n }, () => Math.floor(next() * 256));
	};
}
