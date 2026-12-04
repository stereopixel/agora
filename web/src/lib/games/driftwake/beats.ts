/**
 * What just happened at a Driftwake table, read from new events (pure): the beats shown over the
 * board one at a time (a roll of the peril dice, a job's result and what it paid, a module or
 * crew card got, a hired hand, an ambition claimed) and each seat's changes for the pills on its
 * mat (Renown, Scrip earned or spent, cards played). Only public events; nothing hidden is named.
 */
import type { Event } from '#lib/engine/driftwake.js';
import { RULES } from './data.js';

/** One seat's part of a job's result. */
export interface Row {
	seat: number;
	renown: number;
	scrip: number;
	/** Renown lost to peril. */
	lost: number;
}

/** What someone just got: a module, a crew card or a hired hand's card. */
export type Got = { module: number } | { crew: number } | { face: number };

export type Beat =
	| {
			kind: 'got';
			seat: number;
			/** Bought for Scrip, taken as a bonus, installed free, or hired for the job. */
			how: 'bought' | 'took' | 'installed' | 'hired';
			card: Got;
			/** Scrip spent. */
			cost: number;
	  }
	| { kind: 'roll'; seat: number; dice: number[] }
	| { kind: 'result'; job: number; success: boolean; rows: Row[] }
	| { kind: 'claimed'; seat: number; ambition: number };

/** Some of one thing on a seat's pill: Renown or Scrip gained or lost, or cards played. */
export type Part =
	{ what: 'renown' | 'scrip'; n: number } | { what: 'card'; n: number; face: number };

export interface Happened {
	beats: Beat[];
	/** Renown and Scrip paid or lost. */
	gains: Map<number, Part[]>;
	/** Scrip spent buying. */
	spent: Map<number, number>;
	/** Cards played, by seat, oldest first. */
	played: Map<number, number[]>;
}

/**
 * The beats and changes in `fresh` (the new events, oldest first). `bonus` is the seat that was
 * taking a bonus card before them: a crew card it keeps costs nothing (a bonus module only
 * installs, so it never reads as bought).
 */
export function happened(fresh: Event[], bonus: number | null = null): Happened {
	const beats: Beat[] = [];
	const spent = new Map<number, number>();
	const played = new Map<number, number[]>();
	/** Modules just bought, whose install is part of the same beat. */
	const bought = new Set<number>();
	const got = (seat: number, how: Extract<Beat, { kind: 'got' }>['how'], card: Got, cost = 0) => {
		beats.push({ kind: 'got', seat, how, card, cost });
		if (cost) spent.set(seat, (spent.get(seat) ?? 0) + cost);
	};
	const totals = new Map<number, { renown: number; scrip: number }>();
	const add = (seat: number, what: 'renown' | 'scrip', n: number) => {
		if (!n) return;
		const t = totals.get(seat) ?? { renown: 0, scrip: 0 };
		t[what] += n;
		totals.set(seat, t);
	};
	let result: Extract<Beat, { kind: 'result' }> | null = null;
	const row = (seat: number): Row => {
		let r = result!.rows.find((x) => x.seat === seat);
		if (!r) {
			r = { seat, renown: 0, scrip: 0, lost: 0 };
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
				result = { kind: 'result', job: e.job, success: e.success, rows: [] };
				beats.push(result);
				break;
			case 'paid':
				add(e.seat, 'renown', e.renown);
				add(e.seat, 'scrip', e.scrip);
				if (result) {
					const r = row(e.seat);
					r.renown += e.renown;
					r.scrip += e.scrip;
				}
				break;
			case 'peril':
				add(e.seat, 'renown', -e.lost);
				if (result && e.lost) row(e.seat).lost += e.lost;
				break;
			case 'heldDock':
				// D4.4: holding dock pays 1 Scrip.
				add(e.seat, 'scrip', 1);
				break;
			case 'swappedJob':
				if (e.paid) add(e.seat, 'scrip', -1);
				break;
			case 'claimed':
				// D10.2: each ambition claimed is 1 Renown.
				add(e.seat, 'renown', 1);
				beats.push({ kind: 'claimed', seat: e.seat, ambition: e.ambition });
				break;
			case 'played':
				played.set(e.seat, [...(played.get(e.seat) ?? []), e.face]);
				break;
			case 'hired':
				// D8: a hand hired for the job; it is paid for out of the hirer's share.
				got(e.seat, 'hired', { face: e.face });
				break;
			case 'bought':
				if (e.module !== null) {
					bought.add(e.module);
					got(e.seat, 'bought', { module: e.module }, RULES.modules[e.module].cost);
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
				if (!bought.delete(e.module)) got(e.seat, 'installed', { module: e.module });
				break;
			case 'turn':
				result = null;
				break;
		}
	}
	const gains = new Map<number, Part[]>();
	for (const [seat, t] of totals) {
		const parts: Part[] = [];
		if (t.renown) parts.push({ what: 'renown', n: t.renown });
		if (t.scrip) parts.push({ what: 'scrip', n: t.scrip });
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
			const scrip = (parts.find((p) => p.what === 'scrip')?.n ?? 0) - cost;
			parts = parts.filter((p) => p.what !== 'scrip');
			if (scrip) parts.push({ what: 'scrip', n: scrip });
		}
		const faces = new Map<number, number>();
		for (const f of h.played.get(seat) ?? []) faces.set(f, (faces.get(f) ?? 0) + 1);
		for (const [face, n] of faces) parts.push({ what: 'card', n, face });
		if (parts.length) out.set(seat, parts);
	}
	return out;
}

/** The peril a roll shows (a die's face is its peril, D1.6). */
export const perilOf = (dice: number[]) => dice.reduce((a, b) => a + b, 0);
