/**
 * What just happened at a Driftwake table, read from new events (pure): the beats shown over the
 * board one at a time (a roll of the hazard dice, a contract's result and what it paid, a ship part or
 * crew card got, a hired hand, an objective claimed) and each seat's changes for the pills on its
 * mat (Prestige, Credits earned or spent, cards played). Only public events; nothing hidden is named.
 */
import type { Event } from '#lib/engine/driftwake.js';
import { RULES } from './data.js';

/** One seat's part of a contract's result. */
export interface Row {
	seat: number;
	prestige: number;
	credits: number;
	/** Prestige lost to hazard. */
	lost: number;
}

/** What someone just got: a ship part, a crew card or a hired hand's card. */
export type Got = { shipPart: number } | { crew: number } | { face: number };

export type Beat =
	| {
			kind: 'got';
			seat: number;
			/** Bought for Credits, taken as a bonus, installed free, or hired for the contract. */
			how: 'bought' | 'took' | 'installed' | 'hired';
			card: Got;
			/** Credits spent. */
			cost: number;
	  }
	| { kind: 'roll'; seat: number; dice: number[] }
	| { kind: 'result'; contract: number; success: boolean; rows: Row[] }
	| { kind: 'claimed'; seat: number; objective: number };

/** Some of one thing on a seat's pill: Prestige or Credits gained or lost, or cards played. */
export type Part =
	{ what: 'prestige' | 'credits'; n: number } | { what: 'card'; n: number; face: number };

export interface Happened {
	beats: Beat[];
	/** Prestige and Credits paid or lost. */
	gains: Map<number, Part[]>;
	/** Credits spent buying. */
	spent: Map<number, number>;
	/** Cards played, by seat, oldest first. */
	played: Map<number, number[]>;
}

/**
 * The beats and changes in `fresh` (the new events, oldest first). `bonus` is the seat that was
 * taking a bonus card before them: a crew card it keeps costs nothing (a bonus ship part only
 * installs, so it never reads as bought).
 */
export function happened(fresh: Event[], bonus: number | null = null): Happened {
	const beats: Beat[] = [];
	const spent = new Map<number, number>();
	const played = new Map<number, number[]>();
	/** Ship Parts just bought, whose install is part of the same beat. */
	const bought = new Set<number>();
	const got = (seat: number, how: Extract<Beat, { kind: 'got' }>['how'], card: Got, cost = 0) => {
		beats.push({ kind: 'got', seat, how, card, cost });
		if (cost) spent.set(seat, (spent.get(seat) ?? 0) + cost);
	};
	const totals = new Map<number, { prestige: number; credits: number }>();
	const add = (seat: number, what: 'prestige' | 'credits', n: number) => {
		if (!n) return;
		const t = totals.get(seat) ?? { prestige: 0, credits: 0 };
		t[what] += n;
		totals.set(seat, t);
	};
	let result: Extract<Beat, { kind: 'result' }> | null = null;
	const row = (seat: number): Row => {
		let r = result!.rows.find((x) => x.seat === seat);
		if (!r) {
			r = { seat, prestige: 0, credits: 0, lost: 0 };
			result!.rows.push(r);
		}
		return r;
	};
	for (const e of fresh) {
		switch (e.type) {
			case 'rolled':
				if (e.dice.length) beats.push({ kind: 'roll', seat: e.seat, dice: e.dice });
				break;
			case 'done':
				result = { kind: 'result', contract: e.contract, success: e.success, rows: [] };
				beats.push(result);
				break;
			case 'paid':
				add(e.seat, 'prestige', e.prestige);
				add(e.seat, 'credits', e.credits);
				if (result) {
					const r = row(e.seat);
					r.prestige += e.prestige;
					r.credits += e.credits;
				}
				break;
			case 'hazard':
				add(e.seat, 'prestige', -e.lost);
				if (result && e.lost) row(e.seat).lost += e.lost;
				break;
			case 'stayedAtBase':
				// D4.4: staying at base pays 1 Credits.
				add(e.seat, 'credits', 1);
				break;
			case 'swappedContract':
				if (e.paid) add(e.seat, 'credits', -1);
				break;
			case 'claimed':
				// D10.2: each objective claimed is 1 Prestige.
				add(e.seat, 'prestige', 1);
				beats.push({ kind: 'claimed', seat: e.seat, objective: e.objective });
				break;
			case 'played':
				played.set(e.seat, [...(played.get(e.seat) ?? []), e.face]);
				break;
			case 'hired':
				// D8: a hand hired for the contract; it is paid for out of the hirer's share.
				got(e.seat, 'hired', { face: e.face });
				break;
			case 'bought':
				if (e.shipPart !== null) {
					bought.add(e.shipPart);
					got(e.seat, 'bought', { shipPart: e.shipPart }, RULES.shipParts[e.shipPart].cost);
				} else if (e.crew !== null) {
					const free = e.seat === bonus;
					got(
						e.seat,
						free ? 'took' : 'bought',
						{ crew: e.crew },
						free ? 0 : RULES.crew[e.crew].cost
					);
				}
				break;
			case 'installed':
				if (!bought.delete(e.shipPart)) got(e.seat, 'installed', { shipPart: e.shipPart });
				break;
			case 'turn':
				result = null;
				break;
		}
	}
	const gains = new Map<number, Part[]>();
	for (const [seat, t] of totals) {
		const parts: Part[] = [];
		if (t.prestige) parts.push({ what: 'prestige', n: t.prestige });
		if (t.credits) parts.push({ what: 'credits', n: t.credits });
		if (parts.length) gains.set(seat, parts);
	}
	return { beats, gains, spent, played };
}

/** Each seat's pill: pay and losses with what it spent taken off, then the cards it played. */
export function pills(h: Happened): Map<number, Part[]> {
	const out = new Map<number, Part[]>();
	for (const seat of new Set([...h.gains.keys(), ...h.spent.keys(), ...h.played.keys()])) {
		let parts = [...(h.gains.get(seat) ?? [])];
		const cost = h.spent.get(seat);
		if (cost) {
			const credits = (parts.find((p) => p.what === 'credits')?.n ?? 0) - cost;
			parts = parts.filter((p) => p.what !== 'credits');
			if (credits) parts.push({ what: 'credits', n: credits });
		}
		const faces = new Map<number, number>();
		for (const f of h.played.get(seat) ?? []) faces.set(f, (faces.get(f) ?? 0) + 1);
		for (const [face, n] of faces) parts.push({ what: 'card', n, face });
		if (parts.length) out.set(seat, parts);
	}
	return out;
}

/** The hazard a roll shows (a die's face is its hazard, D1.6). */
export const hazardOf = (dice: number[]) => dice.reduce((a, b) => a + b, 0);
