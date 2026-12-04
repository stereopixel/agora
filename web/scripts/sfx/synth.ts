/**
 * Tiny offline synth for rendering sound effects to samples. Everything is deterministic (seeded
 * noise), so rendering twice gives the same files. Used only by `render.ts`, never shipped.
 */
export const RATE = 48000;

export type Samples = Float32Array;

/** Seeded noise in [-1, 1]. */
export function rng(seed: number) {
	let s = seed >>> 0 || 1;
	return () => {
		s ^= s << 13;
		s >>>= 0;
		s ^= s >>> 17;
		s ^= s << 5;
		s >>>= 0;
		return (s / 0xffffffff) * 2 - 1;
	};
}

export const silent = (sec: number): Samples => new Float32Array(Math.round(sec * RATE));

/** Exponential attack/decay envelope value at time t for a sound of `dur` seconds. */
export function env(t: number, dur: number, attack = 0.005, curve = 4) {
	if (t < 0 || t > dur) return 0;
	const a = Math.min(1, t / attack);
	return a * Math.exp((-curve * t) / dur);
}

export interface Tone {
	freq: number | ((t: number) => number);
	dur: number;
	gain?: number;
	wave?: 'sine' | 'tri' | 'square';
	attack?: number;
	curve?: number;
	/** Seconds into the sound the tone starts. */
	at?: number;
	/** Adds overtones (2×, 3×) for a woody or bell timbre. */
	partials?: number[];
}

const wave = (kind: Tone['wave'], ph: number) =>
	kind === 'square'
		? Math.sign(Math.sin(ph)) * 0.6
		: kind === 'tri'
			? (2 / Math.PI) * Math.asin(Math.sin(ph))
			: Math.sin(ph);

/** Mixes tones into `out`. */
export function addTone(out: Samples, tone: Tone) {
	const at = Math.round((tone.at ?? 0) * RATE);
	const n = Math.round(tone.dur * RATE);
	const partials = tone.partials ?? [1];
	let phase = 0;
	for (let i = 0; i < n && at + i < out.length; i++) {
		const t = i / RATE;
		const f = typeof tone.freq === 'function' ? tone.freq(t) : tone.freq;
		phase += (2 * Math.PI * f) / RATE;
		let v = 0;
		partials.forEach((p, k) => (v += wave(tone.wave, phase * p) / (k + 1)));
		out[at + i] += v * (tone.gain ?? 0.5) * env(t, tone.dur, tone.attack, tone.curve);
	}
}

export interface Noise {
	dur: number;
	gain?: number;
	seed?: number;
	at?: number;
	/** One-pole low-pass cutoff in Hz (a lower one is duller), or a function of time. */
	lowpass?: number | ((t: number) => number);
	/** High-pass cutoff in Hz, to take the thump out. */
	highpass?: number;
	attack?: number;
	curve?: number;
}

export function addNoise(out: Samples, n: Noise) {
	const next = rng(n.seed ?? 1);
	const at = Math.round((n.at ?? 0) * RATE);
	const len = Math.round(n.dur * RATE);
	let lp = 0;
	let hp = 0;
	for (let i = 0; i < len && at + i < out.length; i++) {
		const t = i / RATE;
		let v = next();
		const cut = typeof n.lowpass === 'function' ? n.lowpass(t) : (n.lowpass ?? 20000);
		const a = 1 - Math.exp((-2 * Math.PI * cut) / RATE);
		lp += a * (v - lp);
		v = lp;
		if (n.highpass) {
			const b = 1 - Math.exp((-2 * Math.PI * n.highpass) / RATE);
			hp += b * (v - hp);
			v -= hp;
		}
		out[at + i] += v * (n.gain ?? 0.5) * env(t, n.dur, n.attack, n.curve);
	}
}

/** Scales so the loudest sample hits `peak`, and fades the last few milliseconds so nothing clicks. */
export function finish(s: Samples, peak = 0.8): Samples {
	let max = 0;
	for (const v of s) max = Math.max(max, Math.abs(v));
	const k = max > 0 ? peak / max : 1;
	const fade = Math.min(s.length, Math.round(0.01 * RATE));
	for (let i = 0; i < s.length; i++) s[i] *= k;
	for (let i = 0; i < fade; i++) s[s.length - 1 - i] *= i / fade;
	return s;
}
