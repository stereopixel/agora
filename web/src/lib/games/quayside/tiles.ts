/** Your tiles as the tray shows them: one entry per trade, with what the plan has taken. */
export interface TileCount {
	trade: number;
	/** Not yet used by the plan, so still to place. */
	n: number;
	/** Used by the plan. */
	planned: number;
	/** Held in all. */
	total: number;
}

/** Every trade you hold, by trade, kept in the tray even when the plan has used all of it. */
export function tileCounts(
	held: readonly { trade: number | null }[],
	plan: readonly { trade: number }[]
): TileCount[] {
	const by = new Map<number, number>();
	for (const t of held) if (t.trade !== null) by.set(t.trade, (by.get(t.trade) ?? 0) + 1);
	return [...by.entries()]
		.sort((a, b) => a[0] - b[0])
		.map(([trade, total]) => {
			const planned = plan.filter((p) => p.trade === trade).length;
			return { trade, n: Math.max(0, total - planned), planned, total };
		});
}
