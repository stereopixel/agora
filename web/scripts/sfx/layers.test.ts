import { describe, expect, test } from 'bun:test';
import { CEILING, limit, loudness, peak, room } from './layers.js';
import { mixLoop } from './loops.js';
import { RATE } from './synth.js';

const tone = (sec: number, amp: number, f = 1000) =>
	Float32Array.from(
		{ length: Math.round(sec * RATE) },
		(_, i) => amp * Math.sin((2 * Math.PI * f * i) / RATE)
	);

describe('layers', () => {
	test('loudness: a full-scale 1 kHz sine reads about -3 LUFS, and 6 dB down reads 6 less', () => {
		expect(loudness(tone(1, 1))).toBeCloseTo(-3, 0);
		expect(loudness(tone(1, 0.5))).toBeCloseTo(loudness(tone(1, 1)) - 6.02, 1);
	});

	test('the limiter keeps every sample under the ceiling and leaves quiet parts alone', () => {
		const x = tone(0.5, 0.3);
		x[12000] = 2;
		const y = limit(x);
		expect(peak(y)).toBeLessThanOrEqual(CEILING + 1e-6);
		expect(y[1000]).toBeCloseTo(x[1000], 6);
		expect(y[20000]).toBeCloseTo(x[20000], 6);
	});

	test('the room adds a tail and is the same every time', () => {
		const x = tone(0.1, 0.5);
		const a = room(x, 0.2);
		expect(a.length).toBeGreaterThan(x.length);
		expect(room(x, 0.2)).toEqual(a);
		expect(room(x, 0)).toBe(x);
	});

	test('a loop crossfades its overhang into its start, so the end meets the top', () => {
		// a ramp in stereo: 2 s of loop and 0.5 s of overhang
		const n = Math.round(2.5 * 48000) * 2;
		const ramp = Float32Array.from({ length: n }, (_, i) => Math.floor(i / 2) / (n / 2));
		const out = mixLoop([ramp], 2, 0.5);
		expect(out.length).toBe(Math.round(2 * 48000) * 2);
		// the top starts where the overhang started (the loop's end runs straight into it)
		expect(out[0]).toBeCloseTo(ramp[out.length], 3);
		// past the crossfade it is the recording untouched
		expect(out[out.length - 2]).toBeCloseTo(ramp[out.length - 2], 6);
	});
});
