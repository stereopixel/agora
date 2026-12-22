import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A stylesheet can't know the art root (the published bucket, or the shown skin's set), so a
 * literal `url('/art/...')` in a component loads only where the set is served from this site: the
 * picture silently goes missing elsewhere. Backgrounds read `var(--art-...)` (`artVars`) or a
 * custom property set from the game's `paint` (`cssUrl`).
 */
const ROOT = join(import.meta.dir, '..');

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? walk(p) : p.endsWith('.svelte') ? [p] : [];
	});
}

describe('painted backgrounds', () => {
	test('no component hardcodes a /art/ path in its styles or markup', () => {
		const bad = walk(ROOT).filter((f) => /url\(\s*['"]?\/art\//.test(readFileSync(f, 'utf8')));
		expect(bad.map((f) => f.slice(ROOT.length + 1))).toEqual([]);
	});
});
