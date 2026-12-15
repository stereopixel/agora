/**
 * The demo shop (`STORE=demo`): the account API played in this browser, for showing the shop
 * with no server, database or payment provider. Everyone is signed in as a demo player with
 * coins; buying coins adds them at once and nothing is charged. The wallet lives in
 * localStorage, so it is per browser and starts again when cleared.
 */
import { readStored, writeStored } from '#lib/storage.js';
import prices from '../../../../server/store-prices.json';
import { ApiError, type Api, type Catalog, type Me } from './api.js';

const KEY = 'agora.demoShop';
/** What a demo player starts with: enough to buy a few things and still need more. */
const DEMO_START_COINS = 1500;

interface Wallet {
	coins: number;
	items: string[];
}

function wallet(): Wallet {
	try {
		const w = JSON.parse(readStored(KEY) ?? '') as Wallet;
		if (typeof w.coins === 'number' && Array.isArray(w.items)) return w;
	} catch {
		// first visit, or cleared: a fresh wallet
	}
	return { coins: DEMO_START_COINS, items: [] };
}

const save = (w: Wallet) => writeStored(KEY, JSON.stringify(w));

export const demoApi = {
	async me(): Promise<Me> {
		const w = wallet();
		return {
			user: { id: 'demo', email: 'demo@example.com', name: 'Demo player' },
			items: [...w.items].sort(),
			coins: w.coins,
			orders: []
		};
	},

	async catalog(): Promise<Catalog> {
		const bundles = Object.entries(prices.bundles);
		return {
			open: true,
			products: bundles.map(([item, b]) => ({
				productId: item,
				item,
				name: `${b.coins} coins`,
				price: b.price,
				currency: prices.currency
			})),
			bundles: Object.fromEntries(bundles.map(([item, b]) => [item, b.coins])),
			coins: { ...prices.coins }
		};
	},

	async buy(item: string): Promise<{ item: string; coins: number }> {
		const price = (prices.coins as Record<string, number>)[item];
		if (price === undefined) throw new ApiError(404, 'NOT_FOUND', 'That item isn’t for sale');
		const w = wallet();
		if (w.items.includes(item)) throw new ApiError(409, 'OWNED', 'You already own that');
		if (w.coins < price) throw new ApiError(402, 'COINS', 'Not enough coins');
		const next = { coins: w.coins - price, items: [...w.items, item] };
		save(next);
		return { item, coins: next.coins };
	},

	/** Adds the bundle's coins at once; an empty url tells the account not to leave the page. */
	async checkout(productId: string): Promise<{ url: string }> {
		const b = (prices.bundles as Record<string, { coins: number }>)[productId];
		if (!b) throw new ApiError(404, 'NOT_FOUND', 'That bundle isn’t for sale');
		const w = wallet();
		save({ ...w, coins: w.coins + b.coins });
		return { url: '' };
	},

	async portal(): Promise<{ url: string }> {
		throw new ApiError(400, 'DEMO', 'Orders aren’t kept in the demo shop');
	},

	/** Signing out or deleting the account starts the demo wallet again. */
	async deleteAccount(): Promise<void> {
		save({ coins: DEMO_START_COINS, items: [] });
	},

	async token(): Promise<never> {
		throw new ApiError(400, 'DEMO', 'No badges in the demo shop');
	}
} satisfies Api;
