/**
 * The "one symbol per thing" tenet (docs/ui-standard.md). A refit game names each object once in
 * `games/<g>/symbols.ts`; this checks no two of its objects are drawn alike, and that nothing else
 * in its folder draws one of them its own way: no inline glyph paths, no sprite ids of its
 * symbols, no hard-coded art files, no stand-ins (a card back for a tile, the shared "cards" icon).
 * Games not yet refit are listed in `NOT_YET`; take a game off when its `symbols.ts` lands.
 */
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { clashes, type SymbolSet } from '#lib/design/symbols.js';
import { games } from '#lib/engine/index.js';

const GAME_IDS = games().map((g) => g.id as string);

const NOT_YET = new Set(['briarwood', 'driftwake', 'emberholm', 'hearts', 'marchwall', 'taproom']);
/** Files that may hold a symbol's drawing: the set itself, and the art set it reads from. */
const SOURCES = new Set(['symbols.ts', 'px.ts']);

const DIR = import.meta.dir;

function files(dir: string): string[] {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		if (statSync(p).isDirectory()) return files(p);
		return /\.(ts|svelte)$/.test(f) && !f.endsWith('.test.ts') ? [p] : [];
	});
}

test('every game is refit or waiting on the list', () => {
	for (const id of GAME_IDS) {
		const has = existsSync(join(DIR, id, 'symbols.ts'));
		expect({ id, has: has || NOT_YET.has(id) }).toEqual({ id, has: true });
		expect({ id, listed: has && NOT_YET.has(id) }).toEqual({ id, listed: false });
	}
});

for (const id of GAME_IDS.filter((g) => !NOT_YET.has(g))) {
	describe(`${id} symbols`, async () => {
		const mod = (await import(`./${id}/symbols.ts`)) as Record<string, unknown>;
		const set = Object.values(mod).find(
			(v): v is SymbolSet => !!v && typeof v === 'object' && 'of' in v
		)!;
		const arts = Object.values(set.of).flatMap((s) => (s.art ? [s.art] : []));
		const glyphs = Object.values(set.of).map((s) => s.glyph.d);

		test('no two objects drawn alike', () => {
			expect(clashes(set)).toEqual([]);
		});

		test('drawn only from symbols.ts', () => {
			const found: string[] = [];
			for (const file of files(join(DIR, id))) {
				const name = file.slice(DIR.length + 1);
				if (SOURCES.has(file.split('/').pop()!)) continue;
				const src = readFileSync(file, 'utf8');
				const hit = (why: string) => found.push(`${name}: ${why}`);
				// an inline drawing: a glyph path literal (`d: 'M…'`, `icon: 'M…'`)
				if (/\b(d|icon)\s*:\s*['"`]M/.test(src)) hit('an inline glyph path');
				for (const g of glyphs) if (src.includes(g)) hit('a copy of a symbol glyph');
				// a symbol's painting asked for by name, or any art file by a literal id
				for (const a of arts) {
					if (new RegExp(`(id=|href\\()\\s*["'\`{]?\\s*['"]${a}['"]`).test(src))
						hit(`the "${a}" sprite by name`);
				}
				if (/ART\.href\(\s*['"`]/.test(src)) hit('an art file by a literal id');
				// stand-ins for a symbol
				if (/\bcard:\s*(true|f\.kind)/.test(src)) hit('a card back standing in for a tile');
				if (/icon:\s*'cards'/.test(src)) hit('the "cards" icon standing in for tiles');
			}
			expect(found).toEqual([]);
		});
	});
}
