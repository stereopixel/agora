/** The site's API (`server/`): accounts, the store and entitlement tokens. Never in a game. */

export interface Product {
	productId: string;
	/** The item id peers see (a skin id or a pack id). */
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
	orders: Order[];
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

export const api = {
	/** The signed-in account, or null for a guest. */
	async me(): Promise<Me | null> {
		try {
			return await call<Me>('GET', '/me');
		} catch (e) {
			if (e instanceof ApiError && e.status === 401) return null;
			throw e;
		}
	},
	catalog: () => call<{ open: boolean; products: Product[] }>('GET', '/catalog'),
	checkout: (productId: string) => call<{ url: string }>('POST', '/checkout', { productId }),
	portal: () => call<{ url: string }>('POST', '/me/portal'),
	deleteAccount: () => call<void>('DELETE', '/me'),
	/** A token for one seat's signing key, carrying those of `items` the account owns. */
	token: (key: string, items: string[]) =>
		call<Token>('POST', '/entitlements/token', { key, items })
};
