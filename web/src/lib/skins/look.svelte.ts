/**
 * The skins this browser chose per game, kept in localStorage like the other preferences:
 *
 * - its **look**, read once when this seat's `Join` is made. Choosing a skin you don't own is
 *   harmless: every other seat shows the default for it (`resolve.ts`).
 * - its **view**, the room skins it would rather see tables in itself. Never sent: it changes
 *   only this browser's picture, and only to a skin it may show (`resolveLooks`'s `view`).
 */
import { readStored, writeStored } from '#lib/storage.js';
import type { GameId } from '#lib/engine/index.js';
import { SLOTS, defaultSkin, itemOf, skinById, skinsOfItem, type Skin } from './catalog.js';

type Kind = 'look' | 'view';
type Choice = Record<string, string>;

const key = (kind: Kind, game: GameId) => `agora.${kind}.${game}`;

/** The art slot, and the theme that used to come with it. */
const STYLE = 'style';
const THEME = 'theme';

/**
 * What storage holds, as a choice. A slot set to '' is "the default, on purpose" (a view: "as the
 * table is dressed"). A choice saved while a skin was tiles and theme in one has no theme entry:
 * it keeps both halves.
 */
export function parseChoice(game: GameId, raw: string | null): Choice {
	let saved: unknown;
	try {
		saved = JSON.parse(raw ?? '{}');
	} catch {
		return {};
	}
	if (typeof saved !== 'object' || saved === null) return {};
	const out = Object.fromEntries(
		Object.entries(saved).filter(([slot, id]) => {
			const s = typeof id === 'string' ? skinById(id) : undefined;
			return id === '' || (s?.game === game && s.slot === slot);
		})
	) as Choice;
	const style = skinById(out[STYLE] ?? '');
	if (style && !style.free && !(THEME in out)) {
		const with_ = skinsOfItem(itemOf(style)).find((s) => s.slot === THEME);
		if (with_) out[THEME] = with_.id;
	}
	return out;
}

const read = (kind: Kind, game: GameId) => parseChoice(game, readStored(key(kind, game)));

/** Choices made on this page, slot id → skin id per kind and game (reactive). */
const chosen = $state<Record<Kind, Partial<Record<GameId, Choice>>>>({ look: {}, view: {} });
/** What storage held when first asked (plain: reading must never write state). */
const stored: Record<Kind, Partial<Record<GameId, Choice>>> = { look: {}, view: {} };

function get(kind: Kind, game: GameId): Choice {
	const c = chosen[kind][game];
	if (c) return c;
	if (typeof window === 'undefined') return {};
	return (stored[kind][game] ??= read(kind, game));
}

function set(kind: Kind, game: GameId, next: Choice) {
	chosen[kind][game] = next;
	writeStored(key(kind, game), JSON.stringify(next));
}

/** This browser's choice for a game, slot id → skin id. */
export const lookFor = (game: GameId): Choice => get('look', game);

/** The skin this browser picked for a slot, or the slot's default. */
export const pickedSkin = (game: GameId, slot: string): Skin =>
	skinById(lookFor(game)[slot] ?? '') ?? defaultSkin(game, slot);

/** What goes in a `Join`: the chosen skin ids. */
export const lookIds = (game: GameId): string[] => Object.values(lookFor(game)).filter(Boolean);

/** Every slot said out loud, so picking one half of a skin never brings the other with it. */
const unset = (game: GameId): Choice => Object.fromEntries(SLOTS[game].map((sl) => [sl.id, '']));

export function choose(game: GameId, slot: string, skinId: string) {
	set('look', game, { ...unset(game), ...lookFor(game), [slot]: skinId });
}

/** The room skins this browser sees a game's tables in, slot id → skin id (none: the table's). */
export const viewFor = (game: GameId): Choice => get('view', game);

/** See a room slot in `skinId` from now on, or as each table is dressed (`null`). */
export function chooseView(game: GameId, slot: string, skinId: string | null) {
	set('view', game, { ...unset(game), ...viewFor(game), [slot]: skinId ?? '' });
}

/**
 * The table this browser is at, for the Settings sheet's "Table style": its game, the room skins
 * it was dressed in, and the items this browser owns. Set by the room page; null elsewhere.
 */
export const tableNow = $state<{
	game: GameId | null;
	dressed: Record<string, Skin>;
	items: readonly string[];
}>({ game: null, dressed: {}, items: [] });
