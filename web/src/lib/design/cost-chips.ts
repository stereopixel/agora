import type { IconName } from './Icon.svelte';

export interface CostToken {
	/** Stable key within the cost list. */
	id: string;
	/** Painted asset URL (resource, coin, beer, suit medallion, etc.). */
	img?: string;
	/** Fallback line icon when no painted image is provided. */
	icon?: IconName;
	/** Accessible label ("Brick", "Thaler", "Credits", "Fox"). */
	label: string;
	/** Required count (positive integer). */
	need: number;
	/** Player's current count; when set, lacking units render faded with a dashed ring. */
	have?: number;
	/** Explicit lacking override when affordability isn't a simple `have < need` check. */
	lacking?: boolean;
	/** CSS colour / token for the chip ring (e.g. `var(--eh-hills)`, `var(--bw-fox)`). */
	tone?: string;
	/** `'round'` (default) clips into a ringed circle; `'plain'` draws the painted icon uncropped. */
	shape?: 'round' | 'plain';
}

/** Whether a token list should switch to grouped (`2×`) display. */
export function shouldGroupCosts(
	tokens: readonly CostToken[],
	dense: boolean,
	groupAt = 3
): boolean {
	if (dense) return true;
	let sum = 0;
	for (const t of tokens) sum += Math.max(0, t.need);
	return sum > groupAt;
}

/** Accessible text summary of a cost list ("2 grain, 3 ore"). */
export function costSummary(tokens: readonly CostToken[]): string {
	return tokens
		.filter((t) => t.need > 0)
		.map((t) => `${t.need} ${t.label}`)
		.join(', ');
}
