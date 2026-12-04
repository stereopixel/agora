/** Picking items in the Vagabond's satchel (RULES.md R9): what for, how many, and the move. Pure. */
import type { Action, Prompt, Stage, WItem } from '#lib/engine/briarwood.js';
import { settlesPack } from '../model.js';
import { ofType } from '../plan.js';
import type { Mode } from '../table.types.js';

export type ItemMode = 'damage' | 'capacity' | 'refresh' | 'repair' | 'lieLow';

/** What the satchel's tiles are being picked for, on the Vagabond's own move. */
export function itemModeOf(c: {
	myPrompt: Prompt | null;
	stage: Stage | null;
	mode: Mode | null;
}): ItemMode | null {
	const p = c.myPrompt?.type;
	if (p === 'damage' || p === 'capacity') return p;
	if (c.myPrompt) return null;
	if (c.stage?.type === 'dawn' && c.stage.step === 0) return 'refresh';
	return c.mode === 'repair' || c.mode === 'lieLow' ? c.mode : null;
}

/** How many hits allied warriors could take of the damage asked for. */
export const allyOptions = (legal: Action[]): number[] =>
	[...new Set(ofType(legal, 'damage').map((a) => a.allies))].sort((a, b) => a - b);

export function itemNeed(mode: ItemMode | null, legal: Action[], allyHits: number): number {
	switch (mode) {
		case 'refresh':
			return ofType(legal, 'refresh')[0]?.items.length ?? 0;
		case 'damage':
			return ofType(legal, 'damage').find((a) => a.allies === allyHits)?.items.length ?? 0;
		case 'capacity':
			return ofType(legal, 'capacity')[0]?.items.length ?? 0;
		case 'lieLow':
			return ofType(legal, 'lieLow')[0]?.items.length ?? 0;
		case 'repair':
			return 1;
		default:
			return 0;
	}
}

export function itemOk(mode: ItemMode | null, x: WItem | undefined): boolean {
	if (!x) return false;
	switch (mode) {
		case 'refresh':
			return !x.up;
		case 'damage':
			return !x.damaged;
		case 'repair':
		case 'lieLow':
			return x.damaged;
		default:
			return true;
	}
}

/** The picks after a tap on item `i`: a second tap drops it; a single pick moves. */
export function toggleItem(picks: number[], i: number, need: number): number[] {
	if (picks.includes(i)) return picks.filter((x) => x !== i);
	if (need === 1) return [i];
	return picks.length < need ? [...picks, i] : picks;
}

/** The move the picks make, once there are enough of them. */
export function itemAction(
	mode: ItemMode | null,
	picks: number[],
	need: number,
	items: WItem[],
	allies: number
): Action | null {
	if (picks.length !== need) return null;
	switch (mode) {
		case 'refresh':
			return { type: 'refresh', items: picks };
		case 'damage':
			return { type: 'damage', items: picks, allies };
		case 'capacity':
			return settlesPack(items, picks) ? { type: 'capacity', items: picks } : null;
		case 'lieLow':
			return { type: 'lieLow', items: picks };
		case 'repair':
			return { type: 'repair', item: picks[0] };
		default:
			return null;
	}
}
