/** What the move in hand marks in your hand, on your ship and among the hands for hire. Pure. */
import { ABILITY_SHIP_PART } from '../plan.js';
import { shipPartDef } from '../data.js';
import type { Draft } from '../table.types.js';

export const pickedCard = (d: Draft | null) =>
	d?.action.type === 'play' ? d.action.card.card : null;
export const pickedMerc = (d: Draft | null) => (d?.action.type === 'hire' ? d.action.card : null);
/** The installed part (its id) whose ability it uses. */
export function pickedPart(d: Draft | null, shipParts: number[]): number | null {
	if (d?.action.type !== 'use') return null;
	const name = ABILITY_SHIP_PART[d.action.ability.type];
	return shipParts.find((id) => shipPartDef(id).ability === name) ?? null;
}
