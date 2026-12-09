/**
 * Builds a sound from recordings (`art/audio/src`): each take is layers of clips, trimmed,
 * pitched, filtered, faded and placed in time, then summed, given the shared room and brought to
 * its class's loudness. Everything after decoding is plain arithmetic, so a render is the same
 * every time. Used only by `render.ts`, never shipped.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { RATE, type Samples } from './synth.js';

/** Where the recordings live (each folder is one source; `art/audio/LICENSES.md` lists them). */
export const SRC = join(import.meta.dir, '../../../art/audio/src');

/** One clip in a take. Times are seconds, gains decibels, pitch semitones. */
export interface Layer {
	/** Path under `art/audio/src`, e.g. `kenney-casino/card-slide-1.ogg`. */
	src: string;
	/** Trim: where in the clip to start and stop (default the whole clip). */
	from?: number;
	to?: number;
	/** Where in the take it starts. */
	at?: number;
	gain?: number;
	pitch?: number;
	fadeIn?: number;
	fadeOut?: number;
	/** High-pass and low-pass corners, Hz. */
	hp?: number;
	lp?: number;
}

/**
 * How loud a class of sound is made, as its loudest 400 ms (LUFS): the interface sits under the
 * game, hits sit on top of it.
 */
export const LOUDNESS = { ui: -20, world: -16, hit: -14 } as const;
export type Kind = keyof typeof LOUDNESS;

/** A ceiling every sound stays under (−1 dBFS). */
export const CEILING = 10 ** (-1 / 20);

export interface Take {
	layers: Layer[];
	kind: Kind;
	/** How much of the shared room it gets, 0–1. Default 0.12. */
	room?: number;
}

/** A sound: one take, or several variants the player picks between. */
export type Recipe = Take | Take[];

const cache = new Map<string, Samples>();

/** A clip as 48 kHz mono samples (decoded once by ffmpeg). */
/** Raw 32-bit float samples from ffmpeg (`args` say what to read and how; the output is added). */
export function decode(args: string[], what: string): Float32Array {
	const r = spawnSync('ffmpeg', ['-v', 'error', ...args, '-f', 'f32le', '-'], {
		maxBuffer: 1 << 30
	});
	if (r.status !== 0) throw new Error(`cannot decode ${what}: ${r.stderr}`);
	const b = r.stdout as Buffer;
	return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

export function clip(src: string): Samples {
	let s = cache.get(src);
	if (s) return s;
	s = decode(['-i', join(SRC, src), '-ac', '1', '-ar', String(RATE)], src);
	cache.set(src, s);
	return s;
}

/** RBJ biquad, run in place. */
function biquad(x: Samples, b0: number, b1: number, b2: number, a1: number, a2: number) {
	let x1 = 0,
		x2 = 0,
		y1 = 0,
		y2 = 0;
	for (let i = 0; i < x.length; i++) {
		const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
		x2 = x1;
		x1 = x[i];
		y2 = y1;
		y1 = y;
		x[i] = y;
	}
}

function pass(x: Samples, f: number, high: boolean, q = Math.SQRT1_2) {
	const w = (2 * Math.PI * f) / RATE;
	const cos = Math.cos(w);
	const alpha = Math.sin(w) / (2 * q);
	const a0 = 1 + alpha;
	const b1 = high ? -(1 + cos) : 1 - cos;
	const b0 = high ? (1 + cos) / 2 : (1 - cos) / 2;
	biquad(x, b0 / a0, b1 / a0, b0 / a0, (-2 * cos) / a0, (1 - alpha) / a0);
}

/** Resamples by `ratio` (2 is an octave up), with linear interpolation. */
function repitch(x: Samples, ratio: number): Samples {
	if (ratio === 1) return x;
	const out = new Float32Array(Math.floor(x.length / ratio));
	for (let i = 0; i < out.length; i++) {
		const p = i * ratio;
		const j = Math.floor(p);
		const f = p - j;
		out[i] = x[j] * (1 - f) + (x[j + 1] ?? 0) * f;
	}
	return out;
}

/** One layer, ready to sum. */
export function layer(l: Layer): Samples {
	const all = clip(l.src);
	const from = Math.round((l.from ?? 0) * RATE);
	const to = l.to === undefined ? all.length : Math.min(all.length, Math.round(l.to * RATE));
	let x: Samples = all.slice(from, to);
	if (l.pitch) {
		const ratio = 2 ** (l.pitch / 12);
		// keep what would alias out of the band before pitching up
		if (ratio > 1) pass(x, (RATE / 2 / ratio) * 0.9, false);
		x = repitch(x, ratio);
	}
	if (l.hp) pass(x, l.hp, true);
	if (l.lp) pass(x, l.lp, false);
	const g = 10 ** ((l.gain ?? 0) / 20);
	// a few milliseconds of fade on every cut, so no trim clicks
	const fi = Math.max(1, Math.round((l.fadeIn ?? (l.from ? 0.003 : 0)) * RATE));
	const fo = Math.max(1, Math.round((l.fadeOut ?? 0.005) * RATE));
	for (let i = 0; i < x.length; i++) {
		const a = Math.min(1, i / fi, (x.length - 1 - i) / fo);
		x[i] *= g * Math.max(0, a);
	}
	return x;
}

/** Room: a small Schroeder reverb (four combs into two all-passes), the same for every sound. */
export function room(x: Samples, wet: number): Samples {
	if (wet <= 0) return x;
	const tail = Math.round(0.45 * RATE);
	const out = new Float32Array(x.length + tail);
	const wetBus = new Float32Array(out.length);
	for (const [ms, fb] of [
		[29.7, 0.77],
		[37.1, 0.75],
		[41.1, 0.73],
		[43.7, 0.71]
	]) {
		const d = Math.round((ms / 1000) * RATE);
		const buf = new Float32Array(d);
		let k = 0;
		let lp = 0;
		for (let i = 0; i < out.length; i++) {
			const y = buf[k];
			lp = y * 0.6 + lp * 0.4; // damping: highs die first, like wood and leaves
			buf[k] = (x[i] ?? 0) + lp * fb;
			k = (k + 1) % d;
			wetBus[i] += y / 4;
		}
	}
	for (const [ms, g] of [
		[5, 0.7],
		[1.7, 0.7]
	]) {
		const d = Math.round((ms / 1000) * RATE);
		const buf = new Float32Array(d);
		let k = 0;
		for (let i = 0; i < out.length; i++) {
			const b = buf[k];
			const y = -g * wetBus[i] + b;
			buf[k] = wetBus[i] + g * y;
			k = (k + 1) % d;
			wetBus[i] = y;
		}
	}
	for (let i = 0; i < out.length; i++) out[i] = (x[i] ?? 0) + wetBus[i] * wet;
	return out;
}

/** Seconds over which loudness is measured: short, since most of these sounds are short. */
export const WINDOW = 0.2;

/**
 * K-weighted loudness (ITU BS.1770 weighting) of the loudest `WINDOW` seconds, in LUFS. A 200 ms
 * window rather than the standard 400 ms, so a click and a horn call are judged by their sound
 * and not by the silence after them.
 */
export function loudness(x: Samples): number {
	const k = Float32Array.from(x);
	biquad(
		k,
		1.53512485958697,
		-2.69169618940638,
		1.19839281085285,
		-1.69065929318241,
		0.73248077421585
	);
	biquad(k, 1, -2, 1, -1.99004745483398, 0.99007225036621);
	const w = Math.round(WINDOW * RATE);
	const hop = Math.round(0.02 * RATE);
	let best = 0;
	for (let s = 0; s === 0 || s + w <= k.length; s += hop) {
		let sum = 0;
		for (let i = s; i < s + w; i++) sum += (k[i] ?? 0) ** 2;
		best = Math.max(best, sum / w);
	}
	return -0.691 + 10 * Math.log10(best || 1e-12);
}

export const peak = (x: Samples) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

/** Cuts trailing silence (under −60 dB of the peak) and ends on a short fade. */
function trimTail(x: Samples): Samples {
	const floor = peak(x) * 1e-3;
	let end = x.length;
	while (end > 1 && Math.abs(x[end - 1]) < floor) end--;
	const out = x.slice(0, Math.min(x.length, end + Math.round(0.01 * RATE)));
	const f = Math.round(0.01 * RATE);
	for (let i = 0; i < f && i < out.length; i++) out[out.length - 1 - i] *= i / f;
	return out;
}

/** The most a transient is pulled down to let the body of a sound reach its loudness (dB). */
export const MAX_LIMIT = 9;

/**
 * Holds every sample under the ceiling: gain dips 1 ms ahead of a peak and recovers over 60 ms,
 * so a click's attack is tamed instead of the whole sound being turned down.
 */
export function limit(x: Samples, ceiling = CEILING): Samples {
	const g = new Float32Array(x.length);
	for (let i = 0; i < x.length; i++) g[i] = Math.min(1, ceiling / (Math.abs(x[i]) || 1e-9));
	const attack = 1 / (0.001 * RATE);
	const release = 1 / (0.06 * RATE);
	for (let i = 1; i < g.length; i++) g[i] = Math.min(g[i], g[i - 1] + release);
	for (let i = g.length - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + attack);
	const out = new Float32Array(x.length);
	for (let i = 0; i < x.length; i++) out[i] = Math.max(-ceiling, Math.min(ceiling, x[i] * g[i]));
	return out;
}

/** A take as finished samples: summed, roomed, at its class's loudness and under the ceiling. */
export function take(t: Take): Samples {
	const parts = t.layers.map((l) => ({ at: Math.round((l.at ?? 0) * RATE), x: layer(l) }));
	const len = parts.reduce((n, p) => Math.max(n, p.at + p.x.length), 0);
	const sum = new Float32Array(len);
	for (const { at, x } of parts) for (let i = 0; i < x.length; i++) sum[at + i] += x[i];
	let out = room(sum, t.room ?? 0.12);
	out = trimTail(out);
	let gain = LOUDNESS[t.kind] - loudness(out);
	// limit at most MAX_LIMIT dB of peaks; past that, the whole sound is turned down instead
	const over = 20 * Math.log10(peak(out)) + gain - 20 * Math.log10(CEILING);
	if (over > MAX_LIMIT) gain -= over - MAX_LIMIT;
	const g = 10 ** (gain / 20);
	for (let i = 0; i < out.length; i++) out[i] *= g;
	return limit(out);
}

/** Every variant of a recipe. */
export const takes = (r: Recipe): Take[] => (Array.isArray(r) ? r : [r]);
