/**
 * The terms being put together on the board (D5.1): what each ally gets. The Mission Leader keeps
 * whatever is not given away, so they always add up.
 */
import type { Proposal, Share } from '#lib/engine/driftwake.js';
import { PARTS, totals, type Part } from '../plan.js';

const nothing = (): Record<Part, number> => ({ prestige: 0, credits: 0, bonus: 0, dice: 0 });

export class TermsForm {
	#allies = $state<Record<number, Record<Part, number>>>({});
	#contract = $state<number | null>(null);
	#leader = $state(0);

	/** A negotiation opens: whoever must come along is in already. */
	open(contract: number, leader: number, me: number, seats: number) {
		this.#contract = contract;
		this.#leader = leader;
		this.#allies = {};
		if (me !== leader) this.#allies[me] = nothing();
		else if (seats === 2) this.#allies[1 - leader] = nothing();
	}
	/** Starts from someone's proposal, to change it. */
	from(p: Proposal) {
		this.#allies = Object.fromEntries(
			p.shares.filter((s) => s.seat !== this.#leader).map(({ seat, ...s }) => [seat, { ...s }])
		);
	}
	rest(p: Part): number {
		if (this.#contract === null) return 0;
		const given = Object.values(this.#allies).reduce((n, a) => n + a[p], 0);
		return totals(this.#contract)[p] - given;
	}
	has = (seat: number) => seat === this.#leader || !!this.#allies[seat];
	of = (seat: number, p: Part) =>
		seat === this.#leader ? this.rest(p) : (this.#allies[seat]?.[p] ?? 0);

	toggle(seat: number) {
		if (this.#allies[seat]) delete this.#allies[seat];
		else this.#allies[seat] = nothing();
	}
	/** More or less of something; giving someone something brings them along. */
	add(seat: number, p: Part, by: number) {
		if (by > 0 && this.rest(p) <= 0) return;
		this.#allies[seat] ??= nothing();
		this.#allies[seat][p] = Math.max(0, this.#allies[seat][p] + by);
	}
	/** The shares to propose; null while they name no ally. */
	get shares(): Share[] | null {
		const allies = Object.entries(this.#allies);
		if (this.#contract === null || !allies.length) return null;
		const lead = nothing();
		for (const p of PARTS) lead[p] = this.rest(p);
		return [
			{ seat: this.#leader, ...lead },
			...allies.map(([seat, s]) => ({ seat: Number(seat), ...s }))
		];
	}
}
