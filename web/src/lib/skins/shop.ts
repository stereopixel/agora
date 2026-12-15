/**
 * The item shop as data: what coins buy (skins and packs this build knows that the store prices
 * in coins), how rare each looks, what's featured and what rotates in "Today". Pure, so the
 * screen stays presentational and the picks are testable.
 */
import type { GameId } from '#lib/engine/index.js';
import { PACKS, SKINS, SLOTS, held, skinById, type Pack, type Skin } from '#lib/skins/catalog.js';
import { owns } from '#lib/skins/resolve.js';

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface ShopItem {
	id: string;
	game: GameId;
	kind: 'skin' | 'pack';
	name: string;
	/** What it is: the slot ("Card back") or "Pack". */
	what: string;
	coins: number;
	rarity: Rarity;
	skin?: Skin;
	pack?: Pack;
}

/** Rarity follows price, so a new item needs no extra field: the dearer, the rarer. */
export function rarity(coins: number): Rarity {
	if (coins >= 800) return 'legendary';
	if (coins >= 400) return 'epic';
	if (coins >= 300) return 'rare';
	return 'common';
}

const singular = (label: string) => label.replace(/s$/, '');

/** Everything for sale: skins and packs the store prices in coins, in catalog order. */
export function shopItems(coins: Readonly<Record<string, number>>): ShopItem[] {
	const skins = SKINS.filter((s) => !s.free && coins[s.id] !== undefined).map((s): ShopItem => ({
		id: s.id,
		game: s.game,
		kind: 'skin',
		name: s.name,
		what: singular(SLOTS[s.game].find((sl) => sl.id === s.slot)?.label ?? 'Look'),
		coins: coins[s.id]!,
		rarity: rarity(coins[s.id]!),
		skin: s
	}));
	const packs = PACKS.filter((p) => coins[p.id] !== undefined).map((p): ShopItem => ({
		id: p.id,
		game: p.game,
		kind: 'pack',
		name: `${p.name} pack`,
		what: 'Pack',
		coins: coins[p.id]!,
		rarity: rarity(coins[p.id]!),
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
	s.free ? 'free' : held(s.id, owned) ? 'owned' : owns(s, owned) ? 'free' : (coins[s.id] ?? null);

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

/** The UTC day a time falls in, as a number. */
export const utcDay = (t: number) => Math.floor(t / 86_400_000);

/** "Today": the same `n` items for everyone all of one UTC `day` (see `utcDay`), a different set the next. */
export function today(items: readonly ShopItem[], day: number, n = 6): ShopItem[] {
	let seed = day * 2654435761;
	const rand = () => {
		seed = (seed ^ (seed << 13)) >>> 0;
		seed = (seed ^ (seed >>> 17)) >>> 0;
		seed = (seed ^ (seed << 5)) >>> 0;
		return seed / 2 ** 32;
	};
	const pool = items.filter((i) => i.kind === 'skin');
	for (let i = pool.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[pool[i], pool[j]] = [pool[j]!, pool[i]!];
	}
	return pool.slice(0, n);
}

/** Milliseconds until "Today" changes (the next UTC midnight). */
export const untilRefresh = (now: number) => (utcDay(now) + 1) * 86_400_000 - now;

/** `14:32:10`. */
export function clock(ms: number): string {
	const s = Math.max(0, Math.floor(ms / 1000));
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}
