/**
 * A table's painted art set and theme, from the room skins it shows (`Skins.seen`). A skin with
 * `art` names the folder under `/art/<game>/` its pictures load from (the art kit builds one per
 * skin: `just art-<game> <art>`); one with `theme` names the table theme (`design/themes.ts`).
 *
 * A table provides its art root once (`provideArt`), and every component that draws a picture
 * reads it (`useArt`), so the rulebook, mats and board all follow the skin with no prop threading.
 * Only the shown set's files are ever fetched.
 */
import { getContext, setContext } from 'svelte';
import type { GameId } from '#lib/engine/index.js';
import { themeById, type TableTheme } from '#lib/design/themes.js';
import type { Skin } from './catalog.js';

const VERSIONS: Record<string, string> =
	typeof __ART_VERSIONS__ === 'undefined' ? {} : __ART_VERSIONS__;

/** The query that pins a URL under an art root (`/art/<game>/<set>`) to that set's build, so
 * the browser keeps the file for good and fetches it again only once the set is rebuilt. */
export const artVersion = (root: string): string => {
	const v = VERSIONS[root.replace(/^\/art\//, '')];
	return v ? `?v=${v}` : '';
};

/** The art set a game shows when no skin names one. */
const DEFAULT_ART = 'storybook';

/** The folder a game's art set is served from. */
export const artRoot = (game: GameId, art: string = DEFAULT_ART) => `/art/${game}/${art}`;

/** The art set the shown room skins name (the first that names one), else the default. */
export const artOf = (seen: Record<string, Skin> | undefined): string =>
	Object.values(seen ?? {}).find((s) => s.art)?.art ?? DEFAULT_ART;

/** The theme the shown room skins name, if any (none: the table keeps its default). */
export function themeOf(seen: Record<string, Skin> | undefined): TableTheme | undefined {
	const id = Object.values(seen ?? {}).find((s) => s.theme)?.theme;
	return id ? themeById(id) : undefined;
}

const KEY = Symbol('art');

/** Called by a table while it initialises: its art root, read live (a skin may change). */
export function provideArt(root: () => string) {
	setContext(KEY, root);
}

/** The art root for a picture, from the table above it; the default set outside a table. */
export function useArt(game: GameId): () => string {
	return getContext<(() => string) | undefined>(KEY) ?? (() => artRoot(game));
}
