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
import { defaultSkin, skinById, type Skin } from './catalog.js';

type Kind = 'look' | 'view';
type Choice = Record<string, string>;

const key = (kind: Kind, game: GameId) => `agora.${kind}.${game}`;

function read(kind: Kind, game: GameId): Choice {
	try {
		const raw = JSON.parse(readStored(key(kind, game)) ?? '{}') as unknown;
		if (typeof raw !== 'object' || raw === null) return {};
		return Object.fromEntries(
			Object.entries(raw).filter(
				([slot, id]) =>
					typeof id === 'string' && skinById(id)?.game === game && skinById(id)?.slot === slot
			)
		) as Choice;
	} catch {
		return {};
	}
}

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
export const lookIds = (game: GameId): string[] => Object.values(lookFor(game));

export function choose(game: GameId, slot: string, skinId: string) {
	set('look', game, { ...lookFor(game), [slot]: skinId });
}

/** The room skins this browser sees a game's tables in, slot id → skin id (none: the table's). */
export const viewFor = (game: GameId): Choice => get('view', game);

/** See a room slot in `skinId` from now on, or as each table is dressed (`null`). */
export function chooseView(game: GameId, slot: string, skinId: string | null) {
	const { [slot]: _, ...rest } = viewFor(game);
	set('view', game, skinId ? { ...rest, [slot]: skinId } : rest);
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
