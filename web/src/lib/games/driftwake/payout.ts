/**
 * How a contract ends, as steps (docs/motion.md): first its result, stamped on the contract; then
 * everyone it pays, all in one step, the rewards lifting off the contract a beat apart and staying
 * by their owners' cards; then the hazard nobody blocked, all of it in one step too. The contract
 * stays up until the last of them. Pure.
 */
import { countUp, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Part, ReceiptItem, Step } from '#lib/design/motion/story.js';
import { othersFirst } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/driftwake.js';
import { MISSION, matAt, paysAt, receiptAt, riskAt } from './anchors.js';
import { contract } from './data.js';
import { paint } from './paint.js';
import type { Scene, Teller } from './story.js';
import { DW } from './symbols.js';
import { KEY, type HeldMission, type HeldSeat } from './told.js';

export type What = 'Prestige' | 'Credits' | 'Bonus';
export type Untold = Omit<Step, 'id'>;

/** ms at normal pace. */
const RESULT = 1700;
/** When the first reward lifts off, how far apart the players and one player's pieces are, how long
 * each is in the air, and how long everything stays to be read. */
const PAY = { starts: 250, seat: 220, piece: 110, air: 1100, rest: 2300 };
const HIT = { starts: 500, seat: 160, rest: 1900 };
/** Pieces in the air for one amount: the receipt says how many. */
const MOST = 3;
/** So the stamp stays on the contract from one step to the next. */
const OVERLAP = 60;

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function item(what: What, n: number, root?: string): ReceiptItem {
	const img = { Prestige: paint.prestige, Credits: paint.credits, Bonus: paint.bonus }[what];
	return { img: img(root), name: what, n };
}

export interface Share {
	seat: number;
	prestige: number;
	credits: number;
	bonus: number;
	lost: number;
}

/** What each player on the contract got and lost, others first and you last. */
export function sharesOf(was: PublicView, after: Event[], success: boolean, me: number): Share[] {
	const all = othersFirst(was.seats, me).map((seat): Share => ({
		seat,
		prestige: 0,
		credits: 0,
		bonus: success ? (was.run?.shares.find((s) => s.seat === seat)?.bonus ?? 0) : 0,
		lost: 0
	}));
	const of = (seat: number) => all.find((s) => s.seat === seat)!;
	for (const e of after) {
		if (e.type === 'paid') {
			of(e.seat).prestige += e.prestige;
			of(e.seat).credits += e.credits;
		} else if (e.type === 'hazard') of(e.seat).lost += e.lost;
	}
	return all;
}

const got = (s: Share): [What, number][] =>
	(
		[
			['Prestige', s.prestige],
			['Credits', s.credits],
			['Bonus', s.bonus]
		] as [What, number][]
	).filter(([, n]) => n > 0);

const words = (s: Share) => {
	const all = got(s).map(([what, n]) =>
		what === 'Prestige' ? `${n} Prestige` : plural(n, what === 'Bonus' ? 'bonus card' : 'Credit')
	);
	return listed(all);
};
const listed = (all: string[]) =>
	all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : (all[0] ?? '');

/** "You: 1 bonus card. Ada and Basil: 1 Credit each." Yours first, the same amounts together. */
export function whoGot(rows: { seat: number; text: string }[], t: Teller): string {
	const same = new Map<string, number[]>();
	const mine = (r: { seat: number }) => Number(r.seat !== t.me);
	for (const r of [...rows].sort((a, b) => mine(a) - mine(b)))
		same.set(r.text, [...(same.get(r.text) ?? []), r.seat]);
	return [...same]
		.map(
			([text, seats]) => `${listed(seats.map(t.who))}: ${text}${seats.length > 1 ? ' each' : ''}.`
		)
		.join(' ');
}

export function payout(
	was: PublicView,
	now: PublicView,
	after: Event[],
	{ id, success }: { id: number; success: boolean },
	t: Teller
): Untold[] {
	const shares = sharesOf(was, after, success, t.me);
	const paid = shares.filter((s) => got(s).length);
	const hit = shares.filter((s) => s.lost);
	const on = was.run?.work.map((w) => w.seat) ?? [];
	const voice = (seat: number) => voiceOf(seat, t.me, now.seats);
	const cue = (sound: string, seat: number | null, at: number): Part => ({
		kind: 'cue',
		at,
		cues: [{ id: sound, ...(seat === null ? {} : voice(seat)) } as Cue]
	});
	const receipt = (seat: number, at: number, items: ReceiptItem[]): Part => ({
		kind: 'receipt',
		at,
		seat,
		anchor: receiptAt(seat, t.me),
		who: t.who(seat),
		items
	});
	const stamped = (ms: number): Part => ({
		kind: 'board',
		at: 0,
		ms: ms + OVERLAP,
		data: { kind: 'result', contract: id, success } satisfies Scene
	});
	/** The contract is lit, and the cards of those it is about. */
	const lit = (seats: number[], ...more: string[]) => ({
		seat: seats[0] ?? null,
		focus: [...seats.slice(1).map(matAt), ...more]
	});
	const gets = (seat: number, you: string, they: string) => (seat === t.me ? you : they);

	const result = (): Untold => ({
		...lit(on, MISSION),
		title: `${contract(id).name} ${success ? 'succeeded' : 'failed'}`,
		sub: success
			? 'Everyone on it takes their share.'
			: hit.length
				? 'It pays nothing. Hazard not blocked still costs Prestige.'
				: 'It pays nothing.',
		parts: [
			stamped(RESULT),
			cue(success ? 'driftwake.done' : 'driftwake.failed', null, 200),
			...(success ? [{ kind: 'confetti', at: 350, anchor: MISSION } as Part] : [])
		],
		ms: RESULT
	});

	const pays = (): Untold => {
		const hold: Record<string, unknown> = {};
		const parts: Part[] = [];
		let last = 0;
		paid.forEach((s, k) => {
			const { seat } = s;
			hold[KEY.pay(seat)] = {
				prestige: was.players[seat].prestige,
				credits: was.players[seat].credits
			} satisfies HeldSeat;
			const all = got(s);
			const sofar = (n: number) => all.map(([w, m], i) => item(w, i < n ? m : 0, t.root));
			// each reward keeps its place by the card, so what is in the air lands right on it
			parts.push(receipt(seat, 0, sofar(0)));
			let at = PAY.starts + k * PAY.seat;
			all.forEach(([what, n], i) => {
				for (let j = 0; j < Math.min(n, MOST); j++, at += PAY.piece)
					parts.push({
						kind: 'fly',
						at,
						from: paysAt(what === 'Bonus' ? 'bonus cards' : what),
						to: [`[data-got="${seat}-${what}"]`, matAt(seat)],
						seat,
						img: item(what, n, t.root).img,
						bare: true,
						ms: PAY.air
					});
				const lands = at - PAY.piece + PAY.air;
				parts.push(receipt(seat, lands, sofar(i + 1)));
				if (what === 'Credits')
					parts.push({
						kind: 'cue',
						at: lands,
						cues: countUp(n, { tick: 'driftwake.credit', per: 1 }, voice(seat)).map((c) => c.cue)
					});
				else
					parts.push(
						cue(what === 'Prestige' ? 'driftwake.prestige' : 'driftwake.crew', seat, lands)
					);
				last = Math.max(last, lands);
				if (i === all.length - 1) parts.push({ kind: 'reveal', at: lands, keys: [KEY.pay(seat)] });
			});
		});
		const ms = last + PAY.rest;
		const one = paid.length === 1 ? paid[0] : null;
		return {
			...lit(
				paid.map((s) => s.seat),
				MISSION
			),
			title: one
				? `${t.who(one.seat)} ${gets(one.seat, 'are', 'is')} paid`
				: paid.length === now.seats
					? 'Everyone is paid'
					: paid.length === on.length
						? 'Everyone on it is paid'
						: `${paid.length} players are paid`,
			sub: whoGot(
				paid.map((s) => ({ seat: s.seat, text: words(s) })),
				t
			),
			hold,
			parts: [stamped(ms), ...parts],
			ms
		};
	};

	const hurts = (): Untold => {
		const hold: Record<string, unknown> = {};
		const parts: Part[] = [];
		let last = 0;
		hit.forEach((s, k) => {
			const { seat } = s;
			hold[KEY.hit(seat)] = {
				prestige: was.players[seat].prestige + s.prestige
			} satisfies HeldSeat;
			const won = got(s).map(([w, n]) => item(w, n, t.root));
			const at = HIT.starts + k * HIT.seat;
			const lands = at + PAY.air;
			// a hazard card of its own among the receipts: what was won stays to be compared
			const loss = { ...item('Prestige', -s.lost, t.root), name: 'Lost' };
			parts.push(
				{ kind: 'ring', at: k * HIT.seat, anchors: [riskAt(seat)], seat },
				receipt(seat, 0, [...won, { ...loss, n: 0 }]),
				{
					kind: 'fly',
					at,
					from: [riskAt(seat), MISSION],
					to: [`[data-got="${seat}-Lost"]`, matAt(seat)],
					seat,
					icon: DW.of.hazard.glyph.d,
					ms: PAY.air
				},
				receipt(seat, lands, [...won, loss]),
				cue('driftwake.hazard', seat, lands),
				{ kind: 'reveal', at: lands, keys: [KEY.hit(seat)] }
			);
			last = lands;
		});
		const ms = last + HIT.rest;
		const one = hit.length === 1 ? hit[0] : null;
		const cost = 'Each hazard not blocked costs 1 Prestige.';
		return {
			...lit(
				hit.map((s) => s.seat),
				...hit.map((s) => riskAt(s.seat))
			),
			title: one
				? `${t.who(one.seat)} ${gets(one.seat, 'lose', 'loses')} ${one.lost} Prestige`
				: `Hazard hits ${hit.length === now.seats ? 'everyone' : `${hit.length} players`}`,
			sub: one
				? cost
				: whoGot(
						hit.map((s) => ({ seat: s.seat, text: `−${s.lost} Prestige` })),
						t
					),
			hold,
			parts: [stamped(ms), ...parts],
			ms
		};
	};

	const steps = [result(), ...(paid.length ? [pays()] : []), ...(hit.length ? [hurts()] : [])];
	// the contract and the cards played for it stay up until all of it is told
	if (was.run)
		steps[0].hold = {
			[KEY.mission]: {
				run: was.run,
				board: was.board,
				plays: was.players.map((p) => p.play)
			} satisfies HeldMission
		};
	const end = steps.at(-1)!;
	end.parts.push({ kind: 'reveal', at: end.ms - 50, keys: [KEY.mission] });
	return steps;
}
