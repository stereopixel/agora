/**
 * The skins this browser chose per game (its "look"), kept in localStorage like the other
 * preferences. A table reads it once, when this seat's `Join` is made. Choosing a skin you
 * don't own is harmless: every other seat shows the default for it (`resolve.ts`).
 */
import { readStored, writeStored } from '#lib/storage.js';
import type { GameId } from '#lib/engine/index.js';
import { skinById } from './catalog.js';

const key = (game: GameId) => `agora.look.${game}`;

function read(game: GameId): Record<string, string> {
	try {
		const raw = JSON.parse(readStored(key(game)) ?? '{}') as unknown;
		if (typeof raw !== 'object' || raw === null) return {};
		return Object.fromEntries(
			Object.entries(raw).filter(
				([slot, id]) =>
					typeof id === 'string' && skinById(id)?.game === game && skinById(id)?.slot === slot
			)
		) as Record<string, string>;
	} catch {
		return {};
	}
}

/** Choices made on this page, slot id → skin id per game (reactive). */
const chosen = $state<Partial<Record<GameId, Record<string, string>>>>({});
/** What storage held when first asked (plain: reading must never write state). */
const stored: Partial<Record<GameId, Record<string, string>>> = {};

/** This browser's choice for a game, slot id → skin id. */
export function lookFor(game: GameId): Record<string, string> {
	const c = chosen[game];
	if (c) return c;
	if (typeof window === 'undefined') return {};
	return (stored[game] ??= read(game));
}

/** What goes in a `Join`: the chosen skin ids. */
export const lookIds = (game: GameId): string[] => Object.values(lookFor(game));

export function choose(game: GameId, slot: string, skinId: string) {
	const next = { ...lookFor(game), [slot]: skinId };
	chosen[game] = next;
	writeStored(key(game), JSON.stringify(next));
}
