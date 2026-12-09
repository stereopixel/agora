/** The channel levels a browser keeps (pure: `prefs.svelte.ts` stores them). */
import type { Bus } from './cue.js';

/**
 * Default loudness of each channel under the master volume. Music starts off (0): it is the only
 * channel that downloads minutes of audio, so a player turns it on.
 */
export const DEFAULT_MIX: Readonly<Record<Bus, number>> = { fx: 1, ui: 0.7, amb: 0.5, music: 0 };

/** The stored channel levels, each clamped to 0–1; anything missing or broken is its default. */
export function parseMix(raw: string | null): Record<Bus, number> {
	const out = { ...DEFAULT_MIX };
	let stored: unknown = null;
	try {
		stored = raw ? JSON.parse(raw) : null;
	} catch {
		stored = null;
	}
	if (stored && typeof stored === 'object')
		for (const bus of Object.keys(out) as Bus[]) {
			const v = (stored as Record<string, unknown>)[bus];
			if (typeof v === 'number' && Number.isFinite(v)) out[bus] = Math.min(1, Math.max(0, v));
		}
	return out;
}

/** The stored music choice per game (`{ briarwood: 'bard' }`); anything broken is no choice. */
export function parseChoices(raw: string | null): Record<string, string> {
	try {
		const v: unknown = raw ? JSON.parse(raw) : null;
		if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
		return Object.fromEntries(
			Object.entries(v).filter((e): e is [string, string] => typeof e[1] === 'string')
		);
	} catch {
		return {};
	}
}
