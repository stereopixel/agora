/** A table's log cut into turns, newest first: a `turn` event heads what follows it. Pure. */
export interface TurnGroup<E> {
	/** The turn's place among those kept, oldest 0: stable while events arrive. */
	key: number;
	/** Whose turn; null for what came before the first turn kept. */
	seat: number | null;
	events: E[];
}

export function byTurn<E extends { type: string; seat?: number }>(
	events: readonly E[]
): TurnGroup<E>[] {
	const out: TurnGroup<E>[] = [];
	for (const e of events) {
		if (e.type === 'turn') out.push({ key: out.length, seat: e.seat ?? null, events: [] });
		else {
			if (!out.length) out.push({ key: 0, seat: null, events: [] });
			out[out.length - 1].events.unshift(e);
		}
	}
	return out.reverse();
}
