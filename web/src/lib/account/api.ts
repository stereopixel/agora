/** The site's API (`server/`): accounts, the store and entitlement tokens. Never in a game. */
import { runtimeConfig } from '#lib/config.js';

/** A coin bundle the merchant sells. */
export interface Product {
	productId: string;
	/** The bundle's id (`coins-500`). */
	item: string;
	name: string;
	/** Minor units. */
	price: number;
	currency: string;
}

export interface Order {
	id: string;
	item: string;
	status: 'paid' | 'refunded';
	amount: number;
	currency: string;
	paidAt: string;
}

export interface Me {
	user: { id: string; email: string; name: string };
	items: string[];
	/** Coins to spend in the shop. */
	coins: number;
	orders: Order[];
}

export interface Catalog {
	open: boolean;
	/** What money buys: coin bundles. */
	products: Product[];
	/** Coins each bundle gives, by bundle id. */
	bundles: Record<string, number>;
	/** What coins buy: item id → price in coins. */
	coins: Record<string, number>;
}

export interface Token {
	token: string;
	items: string[];
}

export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		message: string
	) {
		super(message);
	}
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
	const res = await fetch(`/api${path}`, {
		method,
		credentials: 'same-origin',
		headers: body === undefined ? undefined : { 'content-type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(10_000)
	});
	if (res.status === 204) return undefined as T;
	const data = (await res.json().catch(() => null)) as
		(T & { error?: undefined }) | { error: { code: string; message: string } } | null;
	if (!res.ok || !data) {
		const e = data && 'error' in data && data.error ? data.error : null;
		throw new ApiError(
			res.status,
			e?.code ?? 'HTTP',
			e?.message ?? `The server said ${res.status}`
		);
	}
	return data as T;
}

const live = {
	/** The signed-in account, or null for a guest. */
	async me(): Promise<Me | null> {
		try {
			return await call<Me>('GET', '/me');
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) return null;
			throw e;
		}
	},
	catalog: () => call<Catalog>('GET', '/catalog'),
	/** Buys an item with coins: the coins left. */
	buy: (item: string) => call<{ item: string; coins: number }>('POST', '/buy', { item }),
	checkout: (productId: string) => call<{ url: string }>('POST', '/checkout', { productId }),
	portal: () => call<{ url: string }>('POST', '/me/portal'),
	deleteAccount: () => call<void>('DELETE', '/me'),
	/** A token for one seat's signing key, carrying those of `items` the account owns. */
	token: (key: string, items: string[]) =>
		call<Token>('POST', '/entitlements/token', { key, items })
};

/** The demo shop (`STORE=demo`) answers in the browser; loaded only there. */
const demo = () => import('./demo.js').then((m) => m.demoApi);

export type Api = typeof live;

/** One call, answered by the demo when this deployment runs the demo shop, else by the server. */
const route =
	<K extends keyof Api>(name: K) =>
	async (...args: Parameters<Api[K]>) => {
		const impl: Api = runtimeConfig().storeDemo ? await demo() : live;
		return (impl[name] as (...a: Parameters<Api[K]>) => unknown)(...args);
	};

/** The API, or the in-browser demo of it when this deployment runs the demo shop. */
export const api = {
	me: route('me'),
	catalog: route('catalog'),
	buy: route('buy'),
	checkout: route('checkout'),
	portal: route('portal'),
	deleteAccount: route('deleteAccount'),
	token: route('token')
} as Api;
