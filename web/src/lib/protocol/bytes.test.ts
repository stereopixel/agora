import { describe, expect, test } from 'bun:test';
import { frame, fromBase64, toBase64, toHex, unframe } from './bytes.js';

describe('bytes', () => {
	test('base64 round-trips large buffers', () => {
		const big = new Uint8Array(200_000).map((_, i) => i * 7);
		expect(fromBase64(toBase64(big))).toEqual(big);
	});

	test('frames round-trip and a truncated tail is dropped', () => {
		const msgs = [new Uint8Array([1, 2, 3]), new Uint8Array([]), new Uint8Array([9])];
		const f = frame(msgs);
		expect(unframe(f)).toEqual(msgs);
		expect(unframe(f.subarray(0, f.length - 1))).toEqual(msgs.slice(0, 2));
	});

	test('hex', () => expect(toHex(new Uint8Array([0, 15, 255]))).toBe('000fff'));
});
