/**
 * Skins as data. Every game has a painted `style` room slot (`art` folder under `/art/<game>/`
 * built by the art kit: `just art-<game> <art>`, plus optional CSS custom properties in `vars`). A
 * game with table themes has a `theme` slot too (`theme`, from `design/themes.ts`), chosen apart
 * from the art, so any tiles go with any theme. The first skin of a slot is its free default.
 *
 * - A **seat** slot is each player's own, set on that seat's things.
 * - A **room** slot dresses the whole table, and shows the table creator's (seat 0's) choice to
 *   everyone (viewers may still pick their own local `view` of it).
 *
 * A paid skin is sold on its own (its id is the item) and optionally in a pack; several skins may
 * come with one item (`item`: Low poly's tiles and its theme are one purchase). Prices come from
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
	/** Free skins are anyone's; others need their item or one of its packs. */
	free: boolean;
	/** What a paid look is like, in a sentence, for the shop. */
	blurb?: string;
	/** The item it comes with, when that isn't its own id: a skin sold together with another. */
	item?: string;
	/** CSS custom properties the skin sets. */
	vars: Record<string, Tone>;
	/**
	 * A room skin's painted art set: the folder under `/art/<game>/` its table loads
	 * (`skins/art.ts`), built by the art kit as one skin (`just art-<game> <art>`).
	 */
	art?: string;
	/** A theme skin's table theme (`design/themes.ts` id): the panels, bar and rulebook, light and dark. */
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
const TILES_SLOT: SlotDef = {
	id: 'style',
	scope: 'room',
	label: 'Tiles',
	hint: 'The painted tiles, followers and countryside'
};
const THEME_SLOT: SlotDef = {
	id: 'theme',
	scope: 'room',
	label: 'Themes',
	hint: 'The panels, the bar and the rules, in light and dark'
};

export const SLOTS: Record<GameId, SlotDef[]> = {
	quayside: [STYLE_SLOT],
	emberholm: [STYLE_SLOT],
	briarwood: [STYLE_SLOT],
	driftwake: [STYLE_SLOT],
	marchwall: [TILES_SLOT, THEME_SLOT],
	taproom: [STYLE_SLOT],
	mainline: [STYLE_SLOT],
	colossi: [STYLE_SLOT],
	hedgerow: [STYLE_SLOT]
};

/** The custom properties each slot may set; anything else in a skin is ignored. */
export const SLOT_VARS: Record<GameId, Record<string, readonly string[]>> = {
	quayside: { style: [] },
	emberholm: { style: [] },
	briarwood: { style: [] },
	driftwake: { style: [] },
	marchwall: { style: [], theme: [] },
	taproom: { style: [] },
	mainline: { style: [] },
	colossi: { style: [] },
	hedgerow: { style: [] }
};

const style = (
	game: GameId,
	id: string,
	name: string,
	free: boolean,
	blurb?: string,
	art = id
): Skin => ({
	id: `${game}-${id}`,
	game,
	slot: 'style',
	name,
	free,
	blurb,
	vars: {},
	art
});

/** A table theme, sold with the art skin `with` (none: the free default). */
const theme = (
	game: GameId,
	id: string,
	name: string,
	w?: { item: string; theme: string }
): Skin => ({
	id: `${game}-${id}-theme`,
	game,
	slot: 'theme',
	name,
	free: !w,
	vars: {},
	...w
});

export const SKINS: Skin[] = [
	style('quayside', 'storybook', 'Storybook', true),
	style('emberholm', 'storybook', 'Storybook', true),
	style('briarwood', 'storybook', 'Storybook', true),
	style('driftwake', 'storybook', 'Storybook', true),
	style('marchwall', 'storybook', 'Storybook', true),
	style(
		'marchwall',
		'lowpoly',
		'Low poly',
		false,
		'Harvest country: gold fields and blue-roofed towns, with cool, rounded panels like cut glass.'
	),
	style(
		'marchwall',
		'steampunk',
		'Steampunk',
		false,
		'Deep blue country by gaslight, crossed by ivory roads, with riveted brass panels and a bookish serif.'
	),
	theme('marchwall', 'storybook', 'Storybook'),
	theme('marchwall', 'lowpoly', 'Facet', { item: 'marchwall-lowpoly', theme: 'facet' }),
	theme('marchwall', 'steampunk', 'Brass', { item: 'marchwall-steampunk', theme: 'brass' }),
	style('taproom', 'storybook', 'Storybook', true),
	style('mainline', 'storybook', 'Storybook', true),
	style('colossi', 'storybook', 'Storybook', true),
	style('hedgerow', 'storybook', 'Storybook', true)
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

/** The item that lets a seat show a skin: its own id, or the one it comes with. */
export const itemOf = (s: Skin): string => s.item ?? s.id;

/** Everything one item brings, the item's own skin first. */
export const skinsOfItem = (item: string): Skin[] => SKINS.filter((s) => itemOf(s) === item);

/** The packs that contain an item. */
export const packsOf = (item: string) => PACKS.filter((p) => p.skins.includes(item));

/** Whether `items` hold a skin: its item, or a pack that has it. */
export function held(skinId: string, items: readonly string[]): boolean {
	const s = byId.get(skinId);
	const item = s ? itemOf(s) : skinId;
	return items.includes(item) || packsOf(item).some((p) => items.includes(p.id));
}

/** The items (and the packs they come in) a look needs, for the table's badge. */
export function itemsFor(look: readonly string[]): string[] {
	const items = look.flatMap((id) => {
		const s = byId.get(id);
		return s ? [itemOf(s)] : [id];
	});
	return [...new Set([...items, ...items.flatMap((i) => packsOf(i).map((p) => p.id))])];
}

/** Every item id this build sells: paid skins (one id for those sold together) and packs. */
export const ITEMS: string[] = [
	...new Set([...SKINS.filter((s) => !s.free).map(itemOf), ...PACKS.map((p) => p.id)])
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
