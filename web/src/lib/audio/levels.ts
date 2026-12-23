/** The two loudness settings a browser keeps (pure: `prefs.svelte.ts` stores them), each 0–1. */

/** Everything a game or a button does: quiet enough not to startle. */
export const DEFAULT_EFFECTS = 0.8;
/** Music starts on, low under the game. */
export const DEFAULT_MUSIC = 0.4;
/** Taps and other interface sounds sit this far under the game's own, as a gain. */
export const UI_TRIM = 0.7;

/** A stored level, clamped to 0–1; missing or broken, `fallback`. */
export function parseLevel(raw: string | null, fallback: number): number {
	const v = raw === null || raw.trim() === '' ? NaN : Number(raw);
	return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}

/** The track a player repeats, per game (`{ briarwood: 'bard' }`); anything broken is no choice. */
export function parseRepeats(raw: string | null): Record<string, string> {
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
