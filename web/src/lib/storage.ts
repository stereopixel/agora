/**
 * localStorage that never throws: blocked storage (private windows, strict settings) reads as
 * empty and drops writes, so a choice lasts for this page only.
 */
export function readStored(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/** Stores `value` under `key`; `null` removes it. */
export function writeStored(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Storage blocked: nothing to do.
	}
}
