/**
 * Skins as data: every game shares a painted `style` room slot (`art` folder under `/art/<game>/`
 * built by the art kit: `just art-<game> <art>`, plus optional `theme` from `design/themes.ts`
 * and optional CSS custom properties in `vars`). The first skin of a slot is its free default.
 *
 * - A **seat** slot is each player's own, set on that seat's things.
 * - A **room** slot dresses the whole table, and shows the table creator's (seat 0's) choice to
 *   everyone (viewers may still pick their own local `view` of it).
 *
 * A paid skin is sold on its own (its id is the item) and optionally in a pack; prices come from
 * the store's catalog (`/api/catalog`), never from the build. Who may show what is decided in
 * `resolve.ts`.
 */
import type { GameId } from '#lib/engine/index.js';

export type Scope = 'seat' | 'room';

export interface SlotDef {
	id: string;
	scope: Scope;
	/** Plural, for tabs and pickers ("Styles"). */
	label: string;
	/** What the slot changes, for the picker. */
	hint: string;
}

/** A colour for light and dark themes (one string: both). */
export type Tone = string | readonly [light: string, dark: string];

export interface Skin {
	id: string;
	game: GameId;
	slot: string;
	name: string;
	/** Free skins are anyone's; others need the skin or one of its packs. */
	free: boolean;
	/** CSS custom properties the skin sets. */
	vars: Record<string, Tone>;
	/**
	 * A room skin's painted art set: the folder under `/art/<game>/` its table loads
	 * (`skins/art.ts`), built by the art kit as one skin (`just art-<game> <art>`).
	 */
	art?: string;
	/** A room skin's table theme (`design/themes.ts` id): its panels and rulebook page. */
	theme?: string;
}

export interface Pack {
	id: string;
	game: GameId;
	name: string;
	blurb: string;
	skins: string[];
}

const STYLE_SLOT: SlotDef = {
	id: 'style',
	scope: 'room',
	label: 'Styles',
	hint: 'The art and table everyone plays with'
};

export const SLOTS: Record<GameId, SlotDef[]> = {
	quayside: [STYLE_SLOT],
	emberholm: [STYLE_SLOT],
	briarwood: [STYLE_SLOT],
	driftwake: [STYLE_SLOT],
	marchwall: [STYLE_SLOT],
	taproom: [STYLE_SLOT]
};

/** The custom properties each slot may set; anything else in a skin is ignored. */
export const SLOT_VARS: Record<GameId, Record<string, readonly string[]>> = {
	quayside: { style: [] },
	emberholm: { style: [] },
	briarwood: { style: [] },
	driftwake: { style: [] },
	marchwall: { style: [] },
	taproom: { style: [] }
};

const style = (
	game: GameId,
	id: string,
	name: string,
	free: boolean,
	look: Pick<Skin, 'art' | 'theme'> = { art: id }
): Skin => ({ id: `${game}-${id}`, game, slot: 'style', name, free, vars: {}, ...look });

export const SKINS: Skin[] = [
	style('quayside', 'storybook', 'Storybook', true),
	style('emberholm', 'storybook', 'Storybook', true),
	style('briarwood', 'storybook', 'Storybook', true),
	style('driftwake', 'storybook', 'Storybook', true),
	style('marchwall', 'storybook', 'Storybook', true),
	style('marchwall', 'lowpoly', 'Low poly', false, { art: 'lowpoly', theme: 'facet' }),
	style('marchwall', 'steampunk', 'Steampunk', false, { art: 'steampunk', theme: 'brass' }),
	style('taproom', 'storybook', 'Storybook', true)
];

export const PACKS: Pack[] = [];

const byId = new Map(SKINS.map((s) => [s.id, s]));
const packIndex = new Map(PACKS.map((p) => [p.id, p]));

export const skinById = (id: string): Skin | undefined => byId.get(id);

/** A slot's skins, default first. */
export const skinsFor = (game: GameId, slot: string) =>
	SKINS.filter((s) => s.game === game && s.slot === slot);

/** A slot's default skin (sets nothing). */
export const defaultSkin = (game: GameId, slot: string): Skin => skinsFor(game, slot)[0]!;

/** The packs that contain a skin. */
export const packsOf = (skinId: string) => PACKS.filter((p) => p.skins.includes(skinId));

/** Whether `items` hold a skin: its own id, or a pack that has it. */
export const held = (skinId: string, items: readonly string[]): boolean =>
	items.includes(skinId) || packsOf(skinId).some((p) => items.includes(p.id));

/** Every item id this build sells: paid skins and packs. */
export const ITEMS: string[] = [
	...SKINS.filter((s) => !s.free).map((s) => s.id),
	...PACKS.map((p) => p.id)
];

const tone = (t: Tone) => (typeof t === 'string' ? t : `light-dark(${t[0]}, ${t[1]})`);

/** The inline style that applies these skins (only the properties each slot allows). */
export function skinStyle(...skins: (Skin | undefined)[]): string {
	return skins
		.flatMap((s) => {
			if (!s) return [];
			const allowed = SLOT_VARS[s.game][s.slot] ?? [];
			return Object.entries(s.vars).filter(([k]) => allowed.includes(k));
		})
		.map(([k, v]) => `${k}: ${tone(v)}`)
		.join('; ');
}

export const price = (cents: number, currency = 'eur') =>
	cents === 0
		? 'Free'
		: new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100);

/** An item's display name (a skin, or "<pack> pack"), or its id for one this build doesn't know. */
export function itemName(id: string): string {
	const s = byId.get(id);
	if (s) return s.name;
	const p = packIndex.get(id);
	return p ? `${p.name} pack` : id;
}
