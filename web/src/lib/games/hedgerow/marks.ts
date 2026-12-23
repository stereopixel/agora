/**
 * What the table marks (docs/ui-standard.md, tenet 13), from the engine's legal moves and what you
 * have picked so far. A bird of the hand is picked first; then the spaces it can go to. Pure.
 */
import type { Action, Food, Habitat, Step } from '#lib/engine/hedgerow.js';

import { bird, spotKey, type Give } from './data.js';

export interface Marks {
	/** Habitats you can use. */
	use: ReadonlySet<Habitat>;
	/** The next space of these can take the picked bird, or the moving one. */
	spaces: ReadonlySet<Habitat>;
	/** Birds of yours to tap: to lay on, to take an egg from, to copy (`spotKey`). */
	spots: ReadonlySet<string>;
	/** Cards of the hand to tap. */
	hand: ReadonlySet<number>;
	foods: ReadonlySet<Food>;
	/** The dice in the feeder. */
	dice: boolean;
	/** Places of the path. */
	path: ReadonlySet<number>;
	deck: boolean;
	/** Studies, or the birds turned up, to choose one of. */
	choose: ReadonlySet<number>;
}

const none: Marks = {
	use: new Set(),
	spaces: new Set(),
	spots: new Set(),
	hand: new Set(),
	foods: new Set(),
	dice: false,
	path: new Set(),
	deck: false,
	choose: new Set()
};

export function marksFor(
	legal: readonly Action[],
	step: Step | null,
	picked: number | null,
	/** Birds with room for one more of the eggs being laid. */
	room: ReadonlySet<string>
): Marks {
	const gives = legal.flatMap((a) => (a.type === 'give' ? [a.paid] : []));
	const spots = [
		...gives.flatMap((p) => (p.type === 'egg' ? [spotKey(p.of)] : [])),
		...legal.flatMap((a) => (a.type === 'copy' ? [spotKey(a.spot)] : [])),
		...(step?.type === 'lay' ? room : [])
	];
	const plays = legal.flatMap((a) => (a.type === 'play' ? [a] : []));
	const drops = legal.some((a) => a.type === 'drop');
	return {
		...none,
		use: new Set(
			picked === null ? legal.flatMap((a) => (a.type === 'use' ? [a.habitat] : [])) : []
		),
		spaces: new Set([
			...plays.filter((a) => a.card === picked).map((a) => a.habitat),
			...legal.flatMap((a) => (a.type === 'move' ? [a.habitat] : []))
		]),
		spots: new Set(spots),
		hand: new Set([
			...plays.map((a) => a.card),
			...gives.flatMap((p) => (p.type === 'card' ? [p.of] : [])),
			...(drops ? legal.flatMap((a) => (a.type === 'drop' ? a.cards : [])) : [])
		]),
		foods: new Set([
			...legal.flatMap((a) => (a.type === 'pick' ? [a.food] : [])),
			...gives.flatMap((p) => (p.type === 'food' ? [p.of] : []))
		]),
		dice: legal.some((a) => a.type === 'take'),
		path: new Set(legal.flatMap((a) => (a.type === 'drawPath' ? [a.slot] : []))),
		deck: legal.some((a) => a.type === 'drawDeck'),
		choose: new Set(legal.flatMap((a) => (a.type === 'choose' ? [a.card] : [])))
	};
}

/** What the power being asked about gives up. */
export function priceOf(step: Step | null): Give | null {
	if (step?.type !== 'swap') return null;
	const p = bird(step.bird).power;
	const eff = p.type === 'watches' ? p.does[1] : p.type === 'none' ? null : p.does;
	return eff?.type === 'swap' ? eff.of[0] : null;
}

