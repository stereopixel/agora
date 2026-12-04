import { randomBytes, toHex } from '#lib/protocol/bytes.js';

/**
 * This browser's secret for a table code, kept so a reload is the same player to the host: it
 * can't take someone else's seat with it, and a player the host removed stays removed. A fresh
 * private window is a fresh player (that's what locking the table is for).
 */
export function clientIdFor(code: string): string | undefined {
	const key = `agora.client.${code}`;
	try {
		let id = localStorage.getItem(key);
		if (!id || !/^[0-9a-f]{32}$/.test(id)) {
			id = toHex(randomBytes(16));
		}
		localStorage.setItem(key, id);
		return id;
	} catch {
		return undefined;
	}
}
