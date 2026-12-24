/** Ways to pay for a bird (H4.3, H4.4), as the engine counts them (`Cost` in rules.rs). Pure. */
import type { Perch, Purse, Spot } from '#lib/engine/hedgerow.js';
import { HABITATS } from '#lib/engine/hedgerow.js';
import { total, type Bird } from './data.js';

const exact = (need: readonly number[], paid: readonly number[]) => {
	let spare = 0;
	let lack = 0;
	for (let i = 0; i < 5; i++) {
		spare += Math.max(0, paid[i] - need[i]);
		lack += Math.max(0, need[i] - paid[i]);
	}
	return spare === need[5] + 2 * lack;
};

/** What the cost asks for, each way it can be read ("or": one food alone). */
const readings = (b: Bird): number[][] =>
	b.either
		? b.cost.flatMap((n, i) => (n ? [b.cost.map((_, k) => (k === i ? 1 : 0))] : []))
		: [b.cost];

export const pays = (b: Bird, paid: readonly number[]) =>
	readings(b).some((need) => exact(need, paid));

/** Every way to pay out of `purse`, the fewest foods first, then what you have most of. */
export function waysToPay(b: Bird, purse: Purse): Purse[] {
	const most = (b.either ? 1 : total(b.cost)) * 2;
	let all: number[][] = [[]];
	for (let i = 0; i < 5; i++)
		all = all.flatMap((w) =>
			Array.from({ length: Math.min(purse[i], most - total(w)) + 1 }, (_, n) => [...w, n])
		);
	const left = (w: number[]) => Math.min(...w.map((n, i) => (n ? purse[i] - n : 99)));
	return (all.filter((w) => pays(b, w)) as Purse[]).sort(
		(x, y) => total(x) - total(y) || left(y) - left(x)
	);
}

/** Eggs that can be spent, from the birds with the most, so none is emptied early. */
export function eggsToPay(rows: readonly Perch[][], n: number): Spot[] | null {
	const left = rows.flatMap((row, h) =>
		row.map((p, col) => ({ spot: { habitat: HABITATS[h], col }, eggs: p.eggs }))
	);
	const out: Spot[] = [];
	for (let i = 0; i < n; i++) {
		const best = left.reduce((a, b) => (b.eggs > a.eggs ? b : a), { spot: null, eggs: 0 } as {
			spot: Spot | null;
			eggs: number;
		});
		if (!best.spot) return null;
		best.eggs--;
		out.push(best.spot);
	}
	return out;
}
