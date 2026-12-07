import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const root = new URL('../../../../../', import.meta.url).pathname;

describe('the board is not a player', () => {
	test('no art colour is a seat colour (art/marchwall/palette.py)', () => {
		const run = Bun.spawnSync(['python3', `${root}art/marchwall/palette.py`]);
		expect(run.stdout.toString() + run.stderr.toString()).toMatch(/0 too close/);
		expect(run.exitCode).toBe(0);
	});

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
