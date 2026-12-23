/**
 * What the island marks before you pick anything: only your guards with something to do. Building
 * starts from its row in your side, which then marks its places (docs/ui-standard.md, tenet 13).
 */

/** Your standing guards that could do something now, from the Ashfleet moves the engine lists. */
export function readyGuards(
	acts: readonly { type: string; corner?: number | null; from?: number }[]
): number[] {
	const out = new Set<number>();
	for (const a of acts) {
		if ((a.type === 'activate' || a.type === 'promote' || a.type === 'chase') && a.corner != null)
			out.add(a.corner);
		if (a.type === 'move' && a.from != null) out.add(a.from);
	}
	return [...out];
}
