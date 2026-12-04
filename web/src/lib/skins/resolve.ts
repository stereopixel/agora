/**
 * What every seat shows, worked out the same way in every browser from the same inputs: each
 * seat's look (from its signed `Join`), its verified badge (also from the log) and this build's
 * catalog. A skin shows only if it is for this game and slot and is free or owned (its own id or
 * one of its packs is in the seat's verified items); anything else falls back to the default.
 * Seat slots come from each seat's own look; room slots from seat 0's (the table's creator).
 */
import type { GameId } from '#lib/engine/index.js';
import { SLOTS, defaultSkin, packsOf, skinById, skinStyle, type Skin } from './catalog.js';

export interface Skins {
	/** Per seat: the inline style for that seat's things (card backs, pieces). */
	seats: string[];
	/** The inline style for the whole table (felt, board). */
	room: string;
	/** Per seat, slot id → the skin it shows (room slots: seat 0's, on every seat). */
	shown: Record<string, Skin>[];
}

/** Whether `items` (a seat's verified badge items) let it show `skin`. */
export function owns(skin: Skin, items: readonly string[]): boolean {
	return skin.free || items.includes(skin.id) || packsOf(skin.id).some((p) => items.includes(p.id));
}

/** The skin a look picks for one slot, if the seat may show it; else the default. */
function pick(game: GameId, slot: string, look: readonly string[], items: readonly string[]) {
	for (const id of look) {
		const s = skinById(id);
		if (s && s.game === game && s.slot === slot && owns(s, items)) return s;
	}
	return defaultSkin(game, slot);
}

/**
 * @param looks per seat, the skin ids its `Join` asked for
 * @param badges per seat, its verified items (null: none); shorter than `seats` is fine
 */
export function resolveLooks(
	game: GameId,
	seats: number,
	looks: readonly (readonly string[])[],
	badges: readonly ({ items: string[] } | null | undefined)[]
): Skins {
	const slots = SLOTS[game];
	const items = (seat: number) => badges[seat]?.items ?? [];
	const look = (seat: number) => looks[seat] ?? [];
	const room = Object.fromEntries(
		slots
			.filter((sl) => sl.scope === 'room')
			.map((sl) => [sl.id, pick(game, sl.id, look(0), items(0))])
	);
	const shown = Array.from({ length: seats }, (_, seat) => ({
		...room,
		...Object.fromEntries(
			slots
				.filter((sl) => sl.scope === 'seat')
				.map((sl) => [sl.id, pick(game, sl.id, look(seat), items(seat))])
		)
	}));
	return {
		seats: shown.map((by) =>
			skinStyle(...slots.filter((sl) => sl.scope === 'seat').map((sl) => by[sl.id]))
		),
		room: skinStyle(...Object.values(room)),
		shown
	};
}
