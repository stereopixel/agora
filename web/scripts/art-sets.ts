/**
 * Painted art sets on disk: `static/art/<game>/<set>/`, built by the art kit
 * (`just art-<game> <set>`). Shared by `vite.config.ts` (the dev server's `?v=` versions) and
 * `scripts/art-publish.ts` (the bucket's `<game>/<set>/<hash>/` folders), so both hash a set
 * the same way.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** The games whose art comes from the kit, one folder per set. Other `static/art/` folders
 * (covers, site, ui) are small and ship with the site. */
export const KIT_GAMES = [
	'briarwood',
	'colossi',
	'driftwake',
	'emberholm',
	'hedgerow',
	'mainline',
	'marchwall',
	'quayside',
	'taproom'
] as const;

/** `static/art`, from `web/`. */
export const ART_DIR = join(import.meta.dirname, '..', 'static', 'art');

/** The committed manifest: the published hash of every set (`<game>/<set>` → hash). */
export const MANIFEST = join(import.meta.dirname, '..', 'src', 'lib', 'skins', 'art-sets.json');

/** Every file of a set, as paths relative to the set's folder, sorted. */
export function setFiles(dir: string): string[] {
	const walk = (d: string): string[] =>
		readdirSync(d, { withFileTypes: true }).flatMap((e) =>
			e.isDirectory() ? walk(join(d, e.name)) : [relative(dir, join(d, e.name))]
		);
	return walk(dir).sort();
}

/** A set's content hash: 10 hex characters over every file's path and bytes. */
export function setHash(dir: string, files = setFiles(dir)): string {
	const h = createHash('sha1');
	for (const f of files)
		h.update(f)
			.update('\0')
			.update(readFileSync(join(dir, f)));
	return h.digest('hex').slice(0, 10);
}

/** The kit sets built on this machine (`<game>/<set>`). */
export function localSets(): string[] {
	return KIT_GAMES.flatMap((game) => {
		const dir = join(ART_DIR, game);
		if (!existsSync(dir)) return [];
		return (
			readdirSync(dir)
				// `svg` is Briarwood's older baked sprites, in git and not a painted set
				.filter((set) => set !== 'svg' && statSync(join(dir, set)).isDirectory())
				.map((set) => `${game}/${set}`)
		);
	}).sort();
}

/** The local hash of every set built on this machine, plus `covers` for cache-busting box art. */
export function localVersions(): Record<string, string> {
	const versions = Object.fromEntries(localSets().map((k) => [k, setHash(join(ART_DIR, k))]));
	const coversDir = join(ART_DIR, 'covers');
	if (existsSync(coversDir)) versions.covers = setHash(coversDir);
	return versions;
}
