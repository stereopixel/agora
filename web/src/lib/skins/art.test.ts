import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ART_DIR, KIT_GAMES, setHash } from '../../../scripts/art-sets.ts';
import { PUBLISHED_SETS, artRoot, artVersion } from './art.js';
import { SKINS } from './catalog.js';

/** Every art set a skin names (`<game>/<set>`). */
const named = [...new Set(SKINS.filter((s) => s.art).map((s) => `${s.game}/${s.art}`))];

describe('published art sets', () => {
	test('every set a skin names is published and pinned (just art-publish)', () => {
		for (const set of named) expect(PUBLISHED_SETS[set], set).toMatch(/^[0-9a-f]{10}$/);
	});

	test('every skin with art is a kit game, whose sets the image leaves out', () => {
		for (const set of named) expect(KIT_GAMES as readonly string[]).toContain(set.split('/')[0]!);
	});

	// A set rebuilt here but not published would show its old pictures once deployed.
	test.each(named.filter((set) => existsSync(join(ART_DIR, set))))(
		'%s built here is the set that is pinned',
		(set) => {
			expect(setHash(join(ART_DIR, set)), `${set}: run just art-publish ${set}`).toBe(
				PUBLISHED_SETS[set]!
			);
		}
	);
});

describe('art roots', () => {
	test('with no art origin a set loads from this site, its version a query', () => {
		expect(artRoot('marchwall', 'lowpoly')).toBe('/art/marchwall/lowpoly');
		expect(artRoot('emberholm')).toBe('/art/emberholm/storybook');
	});

	test('a published folder carries no query: its name is its version', () => {
		expect(
			artVersion(`https://art.example.com/marchwall/lowpoly/${PUBLISHED_SETS['marchwall/lowpoly']}`)
		).toBe('');
	});
});
