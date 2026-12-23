/** A cost in goods as the shared `CostToken`s (the guards' list on a phone). */
import { GOOD_NAMES, type Counts } from '#lib/engine/emberholm.js';
import type { CostToken } from '#lib/design/CostChips.svelte';
import { GOOD_VARS } from './symbols.js';
import { paint } from './paint.js';

export function costTokens(cost: readonly number[], have: Counts, artRoot: string): CostToken[] {
	const out: CostToken[] = [];
	for (let r = 0; r < cost.length; r++) {
		const need = cost[r] ?? 0;
		if (!need) continue;
		out.push({
			id: `g${r}`,
			img: paint.res(artRoot, r),
			label: GOOD_NAMES[r] ?? `good ${r}`,
			need,
			have: have[r] ?? 0,
			tone: `var(${GOOD_VARS[r]})`
		});
	}
	return out;
}
