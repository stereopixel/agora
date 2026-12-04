import { describe, expect, test } from 'bun:test';
import { frame, Joiner, MAX_FRAME_BYTES } from './link.js';

describe('link framing', () => {
	test('small messages go as they are', () => {
		const msg = { t: 'ping' };
		expect(frame(msg)).toEqual([msg]);
	});

	test('big messages split into frames that fit a data channel and join back', () => {
		const msg = { t: 'log', from: 3, msgs: ['x'.repeat(40_000), 'é'.repeat(9_000)] };
		const frames = frame(msg);
		expect(frames.length).toBeGreaterThan(1);
		for (const f of frames)
			expect(new TextEncoder().encode(JSON.stringify(f)).length).toBeLessThan(MAX_FRAME_BYTES);
		const j = new Joiner();
		const out = frames.map((f) => j.take(JSON.parse(JSON.stringify(f))));
		expect(out.slice(0, -1).every((m) => m === undefined)).toBe(true);
		expect(out.at(-1)).toEqual(msg);
		// The joiner is ready for the next message.
		expect(j.take({ t: 'ping' })).toEqual({ t: 'ping' });
	});

	test('pieces out of order or malformed are dropped, not joined', () => {
		const frames = frame({ big: 'y'.repeat(30_000) });
		const j = new Joiner();
		expect(j.take(frames[1])).toBeUndefined();
		expect(j.take({ __piece: { i: 0, n: 2, d: 5 } })).toBeUndefined();
		expect(j.take({ __piece: { i: 0, n: 1e9, d: 'z'.repeat(5_000) } })).toBeUndefined();
		// A fresh message still goes through.
		const again = frame({ big: 'w'.repeat(30_000) }).map((f) => j.take(f));
		expect(again.at(-1)).toEqual({ big: 'w'.repeat(30_000) });
	});
});
