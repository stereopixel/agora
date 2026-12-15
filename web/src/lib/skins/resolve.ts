/**
 * What every seat shows, worked out the same way in every browser from the same inputs: each
 * seat's look (from its signed `Join`), its verified badge (also from the log) and this build's
 * catalog. A skin shows only if it is for this game and slot and is free or owned (its own id or
 * one of its packs is in the seat's verified items); anything else falls back to the default.
 * Seat slots come from each seat's own look; room slots from seat 0's (the table's creator).
 *
 * One exception, local to a browser: a viewer may see the room in a skin of its own (`view`, kept
 * per game in this browser and never sent), if it may show that skin. Only `seen` and `room`
 * change: what the table was dressed in (`shown`) is the same for everyone.
 */
import { runtimeConfig } from '#lib/config.js';
import type { GameId } from '#lib/engine/index.js';
import { SLOTS, defaultSkin, held, skinById, skinStyle, type Skin } from './catalog.js';

export interface Skins {
	/** Per seat: the inline style for that seat's things (card backs, pieces). */
	seats: string[];
	/** The inline style for the whole table (felt, board), as this browser sees it. */
	room: string;
	/** Room slot id → the skin this browser shows: the table's, or its own `view` of it. */
	seen: Record<string, Skin>;
	/** Per seat, slot id → the skin it shows (room slots: seat 0's, on every seat). */
	shown: Record<string, Skin>[];
}

/**
 * Paid skins need their item only where sales are real (`STORE=true`). Before launch, and in the
 * demo shop (`STORE=demo`), every skin is open to everyone, so turning sales on is the whole
 * switch (`e2e:store` / `e2e:looks` cover that path).
 */
const salesLive = () => {
	const c = runtimeConfig();
	return c.store && !c.storeDemo;
};

/** Tests only: act as if sales are (`true`) or are not (`false`) live; `null` follows the config. */
let forced: boolean | null = null;
export function forcePaidRules(on: boolean | null) {
	forced = on;
}

/** Whether `items` (a seat's verified badge items) let it show `skin`. */
export function owns(skin: Skin, items: readonly string[]): boolean {
	return !(forced ?? salesLive()) || skin.free || held(skin.id, items);
}

/** The skin a look picks for one slot, if the seat may show it; else the default. */
function pick(game: GameId, slot: string, look: readonly string[], items: readonly string[]) {
	for (const id of look) {
		const s = skinById(id);
		if (s && s.game === game && s.slot === slot && owns(s, items)) return s;
	}
	return defaultSkin(game, slot);
}

/** What this browser would rather see the room in: its chosen skin ids and its own items. */
export interface View {
	ids: readonly string[];
	items: readonly string[];
}

/**
 * @param looks per seat, the skin ids its `Join` asked for
 * @param badges per seat, its verified items (null: none); shorter than `seats` is fine
 * @param view this browser's own choice for the room slots, shown only to it
 */
export function resolveLooks(
	game: GameId,
	seats: number,
	looks: readonly (readonly string[])[],
	badges: readonly ({ items: string[] } | null | undefined)[],
	view?: View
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
	const seen = Object.fromEntries(
		Object.entries(room).map(([slot, s]) => {
			const own = view && pick(game, slot, view.ids, view.items);
			return [slot, own && view.ids.includes(own.id) ? own : s];
		})
	);
	return {
		seats: shown.map((by) =>
			skinStyle(...slots.filter((sl) => sl.scope === 'seat').map((sl) => by[sl.id]))
		),
		room: skinStyle(...Object.values(seen)),
		seen,
		shown
	};
}
