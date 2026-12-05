/** Choosing objectives (D2.4, D4.4): of those offered, putting one back keeps the rest. Pure. */
import type { ObjectiveView } from '#lib/engine/driftwake.js';
import { RULES } from './data.js';

export function split(held: ObjectiveView[], offered: number[], drop: number) {
	const def = (card: number) => {
		const a = held.find((x) => x.card === card);
		return a ? RULES.objectives[a.id] : undefined;
	};
	return {
		kept: offered.filter((c) => c !== drop).flatMap((c) => def(c) ?? []),
		dropped: def(drop)
	};
}
