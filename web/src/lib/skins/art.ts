/**
 * A table's painted art set and theme, from the room skins it shows (`Skins.seen`). A skin with
 * `art` names the folder under `/art/<game>/` its pictures load from (the art kit builds one per
 * skin: `just art-<game> <art>`); one with `theme` names the table theme (`design/themes.ts`): two
 * slots, so a table's tiles and its theme are chosen apart.
 *
 * A table provides its art root once (`provideArt`), and every component that draws a picture
 * reads it (`useArt`), so the rulebook, mats and board all follow the skin with no prop threading.
 * Only the shown set's files are ever fetched.
 *
 * Where they come from: with `ART_ORIGIN` set (`config.js`, the deployment's art bucket), a set
 * loads from its published folder, `<origin>/<game>/<set>/<hash>`, the hash pinned at build time
 * by `art-sets.json` (`scripts/art-publish.ts` writes it). That folder never changes, so the
 * browser keeps its files for good. Without it (the dev server, tests), a set loads from this
 * site's `/art/<game>/<set>`, built locally, with a `?v=` of its local content hash.
 */
import { getContext, setContext } from 'svelte';
import type { GameId } from '#lib/engine/index.js';
import { runtimeConfig } from '#lib/config.js';
import { themeById, type TableTheme } from '#lib/design/themes.js';
import type { Skin } from './catalog.js';
import PUBLISHED from './art-sets.json';

/** The published hash of every set (`<game>/<set>`). */
export const PUBLISHED_SETS: Readonly<Record<string, string>> = PUBLISHED;

const LOCAL: Record<string, string> =
	typeof __ART_VERSIONS__ === 'undefined' ? {} : __ART_VERSIONS__;

/** The query that pins a URL under a local art root (`/art/<game>/<set>`) to that set's build.
 * Empty under a published root: its folder name is its version already. */
export const artVersion = (root: string): string => {
	const v = root.startsWith('/art/') ? LOCAL[root.slice('/art/'.length)] : undefined;
	return v ? `?v=${v}` : '';
};

/** The deployment's art origin, read once (`config.js` is written before the page loads). */
let origin: string | undefined;
const artOrigin = () => (origin ??= runtimeConfig().artOrigin);

/** Whether `url` is a painted art file: under the art origin, or this site's own `/art/`. */
export function isArt(
	url: string,
	origin = artOrigin(),
	base = globalThis.location?.href
): boolean {
	if (origin && url.startsWith(`${origin}/`)) return true;
	let path: string;
	try {
		path = new URL(url, base ?? 'http://localhost').pathname;
	} catch {
		return false;
	}
	return (
		path.startsWith('/art/') ||
		(!!origin && origin.startsWith('/') && path.startsWith(`${origin}/`))
	);
}

/** The art set a game shows when no skin names one. */
const DEFAULT_ART = 'storybook';

/** The folder a game's art set is served from: its published folder on the art origin when
 * there is one, else this site's own. */
export function artRoot(game: GameId, art: string = DEFAULT_ART): string {
	const hash = PUBLISHED_SETS[`${game}/${art}`];
	return artOrigin() && hash ? `${artOrigin()}/${game}/${art}/${hash}` : `/art/${game}/${art}`;
}

/** The art set the shown room skins name (the first that names one), else the default. */
export const artOf = (seen: Record<string, Skin> | undefined): string =>
	Object.values(seen ?? {}).find((s) => s.art)?.art ?? DEFAULT_ART;

/** The theme the shown room skins name, if any (none: the table keeps its default). */
export function themeOf(seen: Record<string, Skin> | undefined): TableTheme | undefined {
	return themeById(Object.values(seen ?? {}).find((s) => s.theme)?.theme);
}

/** An art URL as a CSS `url(...)` value, for a custom property a stylesheet reads
 * (`style:--bg={cssUrl(paint.floor(art()))}` then `background: var(--bg) ...`): CSS can't know the
 * art root (the published bucket, or the shown skin's set), so a literal `/art/...` path in a
 * stylesheet breaks wherever the set isn't served from this site. */
export const cssUrl = (url: string): string => `url("${url}")`;

const KEY = Symbol('art');

/** Called by a table while it initialises: its art root, read live (a skin may change). */
export function provideArt(root: () => string) {
	setContext(KEY, root);
}

/** The art root for a picture, from the table above it; the default set outside a table. */
export function useArt(game: GameId): () => string {
	return getContext<(() => string) | undefined>(KEY) ?? (() => artRoot(game));
}
