/**
 * The item shop as data: what coins buy (skins and packs this build knows that the store prices
 * in coins), what each brings, its pictures and what it saves. Pure, so the screen stays
 * presentational.
 */
import type { GameId } from '#lib/engine/index.js';
import {
	PACKS,
	SKINS,
	SLOTS,
	held,
	itemOf,
	skinById,
	skinsOfItem,
	type Pack,
	type Skin
} from '#lib/skins/catalog.js';
import { owns } from '#lib/skins/resolve.js';

export interface ShopItem {
	id: string;
	game: GameId;
	kind: 'skin' | 'pack';
	name: string;
	/** What it is: its slots ("Tiles + theme") or "Pack". */
	what: string;
	coins: number;
	/** What it's like, in a sentence. */
	blurb: string;
	/** The skin the item is named for. */
	skin?: Skin;
	/** Everything the item brings, that skin first ("Tiles", "Theme"). */
	skins: Skin[];
	pack?: Pack;
}

/** What a skin changes, by its slot's name ("Tiles", "Theme", "Style"). */
export function partName(s: Skin): string {
	const label = SLOTS[s.game].find((sl) => sl.id === s.slot)?.label ?? 'Look';
	return s.slot === 'style' && label === 'Tiles' ? label : label.replace(/s$/, '');
}
const whatOf = (skins: Skin[]) =>
	skins
		.map(partName)
		.map((n, i) => (i ? n.toLowerCase() : n))
		.join(' + ');

/** Everything for sale: skins and packs the store prices in coins, in catalog order. */
export function shopItems(coins: Readonly<Record<string, number>>): ShopItem[] {
	const skins = SKINS.filter((s) => !s.free && itemOf(s) === s.id && coins[s.id] !== undefined).map(
		(s): ShopItem => ({
			id: s.id,
			game: s.game,
			kind: 'skin',
			name: s.name,
			what: whatOf(skinsOfItem(s.id)),
			coins: coins[s.id]!,
			blurb: s.blurb ?? '',
			skin: s,
			skins: skinsOfItem(s.id)
		})
	);
	const packs = PACKS.filter((p) => coins[p.id] !== undefined).map((p): ShopItem => ({
		id: p.id,
		game: p.game,
		kind: 'pack',
		name: `${p.name} pack`,
		what: 'Pack',
		coins: coins[p.id]!,
		blurb: p.blurb,
		skins: packSkins(p),
		pack: p
	}));
	return [...skins, ...packs];
}

/**
 * Whether the account owns an item: the item itself, or for a skin a pack with it, or for a
 * pack every skin in it. Not `resolve.owns`: before launch that opens every skin to show, but
 * the shop still sells them.
 */
export function ownsItem(item: ShopItem, owned: readonly string[]): boolean {
	if (item.pack) return owned.includes(item.id) || item.pack.skins.every((s) => owned.includes(s));
	return held(item.id, owned);
}

/** What a style takes, for its card: free (also while every skin is open), owned, its price in coins, or nothing known. */
export const skinTag = (
	s: Skin,
	owned: readonly string[],
	coins: Readonly<Record<string, number>>
): 'free' | 'owned' | number | null =>
	s.free
		? 'free'
		: held(s.id, owned)
			? 'owned'
			: owns(s, owned)
				? 'free'
				: (coins[itemOf(s)] ?? null);

/** A pack's skins, as the catalog knows them. */
export const packSkins = (p: Pack): Skin[] => p.skins.map(skinById).filter((s): s is Skin => !!s);

/** What a pack saves against buying its skins one by one (0 when it saves nothing). */
export function packSaving(p: Pack, coins: Readonly<Record<string, number>>): number {
	const apart = p.skins.reduce((n, id) => n + (coins[id] ?? 0), 0);
	return Math.max(0, apart - (coins[p.id] ?? apart));
}

/** The showcase: the dearest items, one per game where it can. */
export function featured(items: readonly ShopItem[], n = 3): ShopItem[] {
	const byPrice = [...items].sort((a, b) => b.coins - a.coins);
	const out: ShopItem[] = [];
	for (const it of byPrice) if (!out.some((o) => o.game === it.game)) out.push(it);
	for (const it of byPrice) if (!out.includes(it)) out.push(it);
	return out.slice(0, n);
}

/** What a picture of a look shows it dressing: all of it, or one part over the free look. */
export type Worn = 'both' | 'tiles' | 'theme';

/** Games whose looks have been photographed (`scripts/shop-shots.ts`). */
const PICTURED: readonly GameId[] = ['marchwall'];

/** A look on the real table, or null when it has no picture (its art's own preview stands in). */
export const shopPicture = (item: ShopItem, worn: Worn, night: boolean): string | null =>
	item.skin && PICTURED.includes(item.game)
		? `/shop/${item.id}-${worn}-${night ? 'dark' : 'light'}.webp`
		: null;

/** The same for a chosen set of skins, or null for a mix nobody has photographed. */
export function lookPicture(game: GameId, skins: readonly Skin[], night: boolean): string | null {
	const art = skins.find((s) => s.art);
	if (!art || !PICTURED.includes(game)) return null;
	const theme = skins.find((s) => s.theme);
	const side = night ? 'dark' : 'light';
	if (!theme) return `/shop/${art.id}-${art.free ? 'both' : 'tiles'}-${side}.webp`;
	if (art.free) return `/shop/${itemOf(theme)}-theme-${side}.webp`;
	return itemOf(art) === itemOf(theme) ? `/shop/${art.id}-both-${side}.webp` : null;
}
