/**
 * What a glade shows while you plan (docs/ui-standard.md, "Where you can act is marked"). The map
 * stays clean until the turn asks for one thing or you press an action: `targets` is empty before
 * that. Then the glades it can go to are `mark`ed (dashes march); once a glade is chosen it is
 * `chosen` and the others hold still, tappable to change your mind. Pure.
 */
export type GladeMark = 'mark' | 'still' | 'from' | 'chosen' | null;

export interface Can {
	/** The glades a tap can use now (`Planner.targets`). */
	targets: ReadonlySet<number>;
	/** A move's origin, tapped first. */
	from: number | null;
	/** The glades of the move waiting for Confirm. */
	chosen: readonly number[];
}

export function markOf(glade: number, c: Can): GladeMark {
	if (c.chosen.includes(glade)) return 'chosen';
	if (c.from === glade) return 'from';
	if (!c.targets.has(glade)) return null;
	return c.chosen.length ? 'still' : 'mark';
}

/** An action with one glade to go to picks it for you: the only one, else null. */
export const onlyGlade = (targets: ReadonlySet<number>, forests: number): number | null =>
	targets.size === 1 && !forests ? [...targets][0] : null;
