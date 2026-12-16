import { afterEach, describe, expect, test } from 'bun:test';
import { runtimeConfig } from './config.js';

const g = globalThis as { window?: unknown };
const withConfig = (c: Record<string, unknown>) => {
	g.window = { __AGORA_CONFIG: c };
	return runtimeConfig();
};
afterEach(() => delete g.window);

describe('the art origin', () => {
	test('a path on this site or an http(s) URL, its trailing slash dropped', () => {
		expect(withConfig({ artOrigin: '/art-sets' }).artOrigin).toBe('/art-sets');
		expect(withConfig({ artOrigin: '/art-sets/' }).artOrigin).toBe('/art-sets');
		expect(withConfig({ artOrigin: 'https://art.example.com/' }).artOrigin).toBe(
			'https://art.example.com'
		);
		expect(withConfig({ artOrigin: 'http://localhost:4390/agora-art' }).artOrigin).toBe(
			'http://localhost:4390/agora-art'
		);
	});

	test('anything else is ignored', () => {
		for (const v of ['//evil.example', '/a/../b', 'art-sets', "/a'b", 'ftp://x', 'https://x/?a', 3])
			expect(withConfig({ artOrigin: v }).artOrigin, String(v)).toBe('');
		expect(runtimeConfig().artOrigin).toBe('');
	});
});
