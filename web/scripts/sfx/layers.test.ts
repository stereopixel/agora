import { describe, expect, test } from 'bun:test';
import { CEILING, limit, loudness, peak, room } from './layers.js';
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
});
