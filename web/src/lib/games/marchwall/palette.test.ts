import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const root = new URL('../../../../../', import.meta.url).pathname;

describe('the board is not a player', () => {
	test('the highlight and the banner tokens are not seat colours either', () => {
		const css = readFileSync(`${root}web/src/app.css`, 'utf8');
		const seats = [...css.matchAll(/--seat-\d:\s*(#[0-9a-f]{6})/gi)].map((m) => m[1].toLowerCase());
		for (const token of ['--mw-legal', '--mw-banner']) {
			const value = css.match(new RegExp(`${token}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1].toLowerCase();
			expect(value, token).toBeDefined();
			expect(seats, token).not.toContain(value!);
		}
	});
});
