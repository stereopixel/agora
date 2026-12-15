/**
 * The signed-in account, if any. Playing never needs one: accounts exist to buy cosmetics. The
 * auth client loads only when someone signs in or out.
 */
import { readStored, writeStored } from '#lib/storage.js';
import { runtimeConfig } from '#lib/config.js';
import { PACKS } from '#lib/skins/catalog.js';
import { api, ApiError, type Me } from './api.js';

/** A hint that this browser has signed in, so guests never ask the API for tokens. */
const HINT = 'agora.signedIn';
const hint = {
	get: () => readStored(HINT) === '1',
	set: (on: boolean) => writeStored(HINT, on ? '1' : null)
};

const auth = () => import('./auth.js').then((m) => m.authClient);

/** better-auth's client answers `{ data, error }`; turn an error into a thrown one. */
function check<T>(r: { data: T | null; error: { message?: string; status?: number } | null }): T {
	if (r.error)
		throw new ApiError(r.error.status ?? 400, 'AUTH', r.error.message ?? 'That didn’t work');
	return r.data as T;
}

export type AccountStatus = 'unknown' | 'guest' | 'signed-in' | 'unavailable';

class Account {
	status = $state<AccountStatus>('unknown');
	me = $state.raw<Me | null>(null);

	/** Asks the API who we are. `unavailable`: no API here (a static deploy, or it's down). */
	async refresh(): Promise<void> {
		try {
			this.me = await api.me();
			this.status = this.me ? 'signed-in' : 'guest';
			hint.set(this.me !== null);
		} catch {
			this.status = 'unavailable';
		}
	}

	/** Like {@link refresh}, but a browser that never signed in is a guest without asking. */
	async refreshIfSignedIn(): Promise<void> {
		if (hint.get() || runtimeConfig().storeDemo) await this.refresh();
		else this.status = 'guest';
	}

	async sendCode(email: string): Promise<void> {
		const c = await auth();
		check(await c.emailOtp.sendVerificationOtp({ email, type: 'sign-in' }));
	}

	async verifyCode(email: string, otp: string): Promise<void> {
		const c = await auth();
		check(await c.signIn.emailOtp({ email, otp }));
		await this.signedIn();
	}

	async passkeySignIn(): Promise<void> {
		const c = await auth();
		check(await c.signIn.passkey());
		await this.signedIn();
	}

	async addPasskey(): Promise<void> {
		const c = await auth();
		check(await c.passkey.addPasskey({ name: deviceName() }));
	}

	async signOut(): Promise<void> {
		if (runtimeConfig().storeDemo) return this.deleteAccount();
		const c = await auth();
		await c.signOut();
		await this.forget();
	}

	async deleteAccount(): Promise<void> {
		await api.deleteAccount();
		await this.forget();
	}

	/** Buys an item with coins; the account then shows it owned and the coins left. */
	async spend(item: string): Promise<void> {
		const { coins } = await api.buy(item);
		if (this.me)
			this.me = { ...this.me, coins, items: [...new Set([...this.me.items, item])].sort() };
	}

	/** Sends the buyer to the merchant's checkout (a coin bundle). */
	async buy(productId: string): Promise<void> {
		const { url } = await api.checkout(productId);
		// the demo shop adds the coins itself and sends nowhere
		if (url) location.assign(url);
		else await this.refresh();
	}

	async portal(): Promise<void> {
		const { url } = await api.portal();
		window.open(url, '_blank', 'noopener');
	}

	/** After buying: show what the account owns now. */
	async purchased(): Promise<void> {
		await this.refresh();
	}

	private async signedIn() {
		await this.refresh();
	}

	private async forget() {
		hint.set(false);
		// the demo shop is never signed out: its wallet just starts again
		if (runtimeConfig().storeDemo) return this.refresh();
		this.me = null;
		this.status = 'guest';
	}
}

export const account = new Account();

function deviceName(): string {
	const ua = navigator.userAgent;
	const os = /Android/.test(ua)
		? 'Android'
		: /iPhone|iPad/.test(ua)
			? 'iOS'
			: /Mac/.test(ua)
				? 'Mac'
				: /Windows/.test(ua)
					? 'Windows'
					: /Linux/.test(ua)
						? 'Linux'
						: 'This device';
	return `${os}, added ${new Date().toLocaleDateString()}`;
}

/**
 * The badge for one seat: the account's token for that seat's signing key (fresh at every
 * table), carrying only what `look` needs (its skins and the packs they come in). Null for
 * guests, when the look needs nothing, and when the API can't be reached. Never throws.
 */
export async function tableBadge(seatKey: string, look: string[]): Promise<string | null> {
	if (runtimeConfig().entitlementKeys.length === 0 || !hint.get() || look.length === 0) return null;
	const packs = PACKS.filter((p) => p.skins.some((s) => look.includes(s))).map((p) => p.id);
	try {
		const t = await api.token(seatKey, [...new Set([...look, ...packs])]);
		return t.items.length ? t.token : null;
	} catch (e) {
		if (e instanceof ApiError && e.status === 401) hint.set(false);
		return null;
	}
}
