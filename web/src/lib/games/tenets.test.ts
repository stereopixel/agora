/**
 * The table standard's tenets that code can check (docs/ui-standard.md, "Checked"), for every game
 * and for the shared code (`design/`, `screens/`). Each test names its tenet. These are the rules a
 * player relies on at every table; how one game looks is tested in its own folder, so changing it
 * never fails another's.
 */
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { games } from '#lib/engine/index.js';

const LIB = join(import.meta.dir, '..');
const WEB = join(LIB, '..', '..');
const ROOT = join(WEB, '..');

const GAMES = games().map((g) => g.id as string);

function files(dir: string, ext = /\.(ts|svelte)$/): string[] {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		if (statSync(p).isDirectory()) return files(p, ext);
		return ext.test(f) && !f.endsWith('.test.ts') ? [p] : [];
	});
}
const rel = (p: string) => p.slice(LIB.length + 1);
const read = (p: string) => readFileSync(p, 'utf8');
/** A file's `<style>` blocks. */
const styles = (src: string) =>
	[...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
/** Comments out, so a doc comment may name what it must not do. */
const code = (src: string) =>
	src
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/^\s*\/\/.*$/gm, '');

const HEX = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?\b/;
/** Class names a utility already owns (Tailwind's, or `app.css`'s own `label`): a component's own
 * class by that name gets the utility's rules too. */
const UTILITY_NAMES = [
	'grid',
	'hidden',
	'flex',
	'block',
	'inline',
	'table',
	'ring',
	'truncate',
	'container',
	'label',
	'border',
	'shadow',
	'rounded',
	'uppercase'
];
const UTILITY_CLASS = new RegExp(`(^|[\\s,}])\\.(${UTILITY_NAMES.join('|')})(?![\\w-])`, 'm');

for (const id of GAMES) {
	describe(id, () => {
		const dir = join(LIB, 'games', id);
		const all = files(dir);
		const table = all.find((f) => /Table\.svelte$/.test(f))!;
		const src = code(read(table));
		/** The table, with the file its story is told from when that is one of its own. */
		const teller = all.filter((f) => /\.svelte\.ts$/.test(f) && /\buseStory</.test(read(f)));
		const state = [src, ...teller.map((f) => code(read(f)))].join('\n');

		// the regions are what players and the checks rely on; TableFrame has them, and a game that needs
		// another arrangement may name them itself
		test('the same places at every table: GameShell, and the named regions', () => {
			expect(src).toMatch(/<GameShell\b/);
			const own = all.map((f) => code(read(f))).join('\n');
			const named = ['opponents', 'board', 'bar'].every((r) => own.includes(`data-region="${r}"`));
			expect(/<TableFrame\b/.test(src) || named).toBe(true);
		});

		test('what just happened is a story, with nothing beside it', () => {
			expect(state).toMatch(/\buseStory</);
			expect(src).toMatch(/<MotionLayer\b/);
			const beside = all.filter((f) => /\bNewsStack\b/.test(code(read(f)))).map(rel);
			expect(beside).toEqual([]);
		});

		test('sounds come with the story: no event plays its own beside it', () => {
			// a sound the table starts itself waits for the story (whenShown), or answers a refusal
			const loose = state
				.split('\n')
				.filter((l) => /sfx\(\)\.play(All)?\(/.test(l))
				.filter((l) => !/whenShown|\.refused'/.test(l));
			expect(loose).toEqual([]);
		});

		test('the table shows what the story has reached (director.scene)', () => {
			expect(state).toMatch(/director\.scene\b/);
			expect(existsSync(join(dir, 'story.ts'))).toBe(true);
			expect(existsSync(join(dir, 'story.test.ts'))).toBe(true);
		});

		test('where you can act is marked: a pure, tested rule and the shared moving mark', () => {
			expect(existsSync(join(dir, 'marks.ts'))).toBe(true);
			expect(existsSync(join(dir, 'marks.test.ts'))).toBe(true);
			const marking = all.filter((f) => /class="act-mark"|<ActMark\b/.test(read(f)));
			expect(marking.length).toBeGreaterThan(0);
		});

		test('your colour is unmistakable: your pieces are drawn as yours (data-mine)', () => {
			expect(all.some((f) => f.endsWith('.svelte') && /\bdata-mine\b/.test(read(f)))).toBe(true);
		});

		test('sound fits the action: no shared casino clips, amounts climb (countUp, or CLIMB per thing)', () => {
			const casino = all
				.filter((f) => !f.endsWith('.test.ts'))
				.filter((f) => /'(piece\.place|card\.flip|chip\.[a-z]+)'/.test(code(read(f))))
				.map(rel);
			expect(casino).toEqual([]);
			const climbs = all.filter((f) => !f.endsWith('.test.ts')).map((f) => code(read(f)));
			expect(climbs.some((c) => /\bcountUp\(|\bCLIMB\[/.test(c))).toBe(true);
		});

		test('the board holds still where it fits: a still camera has no zoom buttons', () => {
			for (const [c] of src.matchAll(/<PanZoom\b[^>]*>/g))
				if (/\bstill\b/.test(c)) expect(c).toMatch(/buttons=\{false\}/);
		});

		test('seat colours come from seats.ts (seatVar, litStyle), never built by hand', () => {
			const byHand = /--(?:on-)?seat(?:-tag)?-(?:\{|\$\{)[^}]*%\s*8/;
			const hits = all.filter((f) => byHand.test(code(read(f)))).map(rel);
			expect(hits).toEqual([]);
		});

		test('colours are tokens: no raw hex', () => {
			const hits = all.filter((f) => HEX.test(code(read(f)))).map(rel);
			expect(hits).toEqual([]);
		});

		test('no class named after a utility', () => {
			const hits = all
				.filter((f) => f.endsWith('.svelte') && styles(read(f)).some((s) => UTILITY_CLASS.test(s)))
				.map(rel);
			expect(hits).toEqual([]);
		});
	});
}

describe('shared code', () => {
	const shared = [...files(join(LIB, 'design')), ...files(join(LIB, 'screens'))].filter((f) =>
		f.endsWith('.svelte')
	);

	test('colours are tokens: no raw hex ', () => {
		expect(shared.filter((f) => HEX.test(code(read(f)))).map(rel)).toEqual([]);
	});

	// "A card" in the standard: one frame for every painted card
	test('a painted card is drawn by the shared GameCard', () => {
		const faces = GAMES.flatMap((g) =>
			files(join(LIB, 'games', g), /(CardFace|[a-z]Card)\.svelte$/)
		);
		// Quayside's `YearCard` is a chart, not a painted card
		expect(faces.length).toBeGreaterThan(5);
		const own = faces.filter(
			(f) => !f.endsWith('YearCard.svelte') && !/GameCard|CardFace|EmberCard/.test(code(read(f)))
		);
		expect(own.map(rel)).toEqual([]);
	});

	test('a see-through dock: everything on it half-clear, and no halo on a solid fill', () => {
		const dock = read(join(LIB, 'design', 'table', 'MarginDock.svelte'));
		expect(dock).toMatch(/\.btn-secondary, \.btn-ghost\)\)\s*\{\s*background: var\(--dock-fill\)/);
		// the halo's own rule leaves out every solid ground (and what is in it), at no weight, so no
		// stylesheet order can bring it back
		const halo = dock.slice(dock.indexOf(':where(.margin-dock)'), dock.indexOf('text-shadow:'));
		for (const solid of [
			'.spot-tag',
			'.btn-primary',
			'.btn-accent',
			'.game-card',
			"[aria-pressed='true']"
		])
			expect(halo.split(solid)).toHaveLength(3);
	});

	test('a handler never clears what its {@const} is read from before using it', () => {
		// `{@const s = peek}` is read afresh: after `peek = null` it is null too (an offer to nobody)
		const hits = files(LIB)
			.filter((f) => f.endsWith('.svelte'))
			.flatMap((f) => {
				const src = read(f);
				return [...src.matchAll(/\{@const (\w+) = ([\w.]+)\}/g)].flatMap(([all, name, from]) =>
					src
						.slice(src.indexOf(all))
						.split(`${from} = null;`)
						.slice(1)
						// what is left of the handler
						.filter((rest) =>
							new RegExp(`\\b${name}\\b`).test(rest.slice(0, rest.search(/^\s*\}\}/m)))
						)
						.map(() => `${rel(f)}: ${name}`)
				);
			});
		expect(hits).toEqual([]);
	});

	test('seat colours come from seats.ts in the shared table parts', () => {
		const byHand = /--(?:on-)?seat(?:-tag)?-(?:\{|\$\{)[^}]*%\s*8/;
		const hits = files(join(LIB, 'design', 'table'))
			.filter((f) => byHand.test(code(read(f))))
			.map(rel);
		expect(hits).toEqual([]);
	});

	test('no class named after a utility', () => {
		const hits = shared.filter((f) => styles(read(f)).some((s) => UTILITY_CLASS.test(s))).map(rel);
		expect(hits).toEqual([]);
	});
});

describe('the docs name what exists', () => {
	/** A backticked path in a doc: has a folder and a file extension, no placeholder. */
	const PATH = /`([\w.\-/[\]]+\/[\w.\-[\]]+\.(?:ts|svelte|md|css|json|rs|py))`/g;
	const BASES = [ROOT, WEB, join(WEB, 'src'), LIB, join(ROOT, 'docs'), join(ROOT, 'crates')];
	for (const doc of ['docs/ui-standard.md', 'docs/motion.md', 'CLAUDE.md']) {
		test(doc, () => {
			const text = read(join(ROOT, doc));
			const missing = [...text.matchAll(PATH)]
				.map((m) => m[1])
				.filter((p) => !/[<>*…]/.test(p))
				.filter((p) => !BASES.some((b) => existsSync(join(b, p))));
			expect(missing).toEqual([]);
		});
	}
});
