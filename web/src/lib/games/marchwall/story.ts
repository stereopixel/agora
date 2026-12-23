/**
 * What just happened on the map, as a story (`design/motion/story.ts`, docs/motion.md): the steps
 * the `Director` plays strictly one after another, in the order the rules resolve them.
 *
 * 1. **The tile lands**, then its follower walks out onto it. (Your own already lie there as your
 *    draft, so they only settle.)
 * 2. **Each finished feature**, a whole step of its own: it lights up with who holds it, each
 *    scorer's points count up in turn (others first, you last), then its followers go home.
 * 3. **The next tile** and whose turn it is wait for all of that (`KEY.next`).
 *
 * The final count (R10) goes feature by feature the same way, at a quicker pace. Pure.
 */
import { countUp, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import { othersFirst, type Part, type Step, type Story } from '#lib/design/motion/story.js';
import type { Event, Follower, Member, Place, PublicView } from '#lib/engine/marchwall.js';
import { capital, count, heldLine, KIND_NAME, names, plural } from './features.js';
import { jobOf, pieceName } from './geometry.js';
import { followerHref } from './px.js';
import { followerKey, KEY } from './told.js';

export interface Teller {
	me: number;
	/** "Ada"; "You" for you. */
	who: (seat: number) => string;
	/** The art set's root, for the followers that walk. */
	root?: string;
}

/** What the map draws itself while a step plays (`boardPart`). */
export type Scene =
	| {
			kind: 'score';
			members: Member[];
			/** Who scores it, in the order they are paid, each from `at` ms. */
			pays: { seat: number; at: number }[];
			points: number;
			/** How long the points take to count up. */
			roll: number;
	  }
	| { kind: 'discard'; tile: number };

type Scored = Extract<Event, { kind: 'scored' }>;

const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
const scoreAt = (seat: number) => [`${matAt(seat)} [data-stat="score"]`, matAt(seat)];
export const spotAt = (f: Pick<Follower, 'tile' | 'piece'>) => `[data-stands="${followerKey(f)}"]`;
/** Lit whole: the map shows what is happening itself. */
const MAP = '[data-region="board"]';

/** ms at normal pace. */
const T = {
	/** The camera reaches another player's tile before it falls. */
	look: 350,
	fall: 550,
	walk: 850,
	/** A feature is lit and named before anyone is paid. */
	light: 1000,
	lightLast: 650,
	pay: 1050,
	payLast: 800,
	flight: 950,
	free: 1200,
	discard: 2000
};

/** The events of `now` not yet in `was`. */
export function freshEvents(was: PublicView, now: PublicView): Event[] {
	const n = now.seq - was.seq;
	return n > 0 ? now.events.slice(Math.max(0, now.events.length - n)) : [];
}

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.seq < was.seq || !was.board.length) return null;
	const steps = tell(was, now, freshEvents(was, now), t);
	if (!steps.length) return null;
	return { steps, summary: steps.map((s) => `${s.title}.${s.sub ? ` ${s.sub}.` : ''}`).join(' ') };
}

function tell(was: PublicView, now: PublicView, fresh: Event[], t: Teller): Step[] {
	const voice = (seat: number) => voiceOf(seat, t.me, now.seats);
	const cue = (id: string, seat: number, at: number): Part => ({
		kind: 'cue',
		at,
		cues: [{ id, ...voice(seat) }]
	});
	const does = (seat: number, verb: string, rest: string) =>
		`${t.who(seat)} ${seat === t.me ? verb : `${verb}s`} ${rest}`;
	const out: Step[] = [];
	let tile = was.board.length;

	fresh.forEach((e, i) => {
		const id = `${now.seq}-${i}`;
		if (e.kind === 'discarded') {
			out.push({
				id,
				seat: e.seat,
				title: 'This tile fits nowhere',
				sub: 'It goes back in the box and another is drawn',
				focus: [MAP],
				parts: [
					{ kind: 'board', at: 0, ms: T.discard, data: { kind: 'discard', tile: e.tile } as Scene },
					cue('marchwall.discard', e.seat, 0)
				],
				ms: T.discard
			});
		} else if (e.kind === 'placed') {
			const next = fresh[i + 1];
			const sent = next?.kind === 'deployed' ? next : null;
			out.push(laid(id, e.seat, tile++, sent));
		} else if (e.kind === 'scored') {
			const step = scored(id, i, e);
			if (step) out.push(step);
		}
	});
	if (!out.length) return out;
	// the next tile, whose turn it is and the claims on the map wait for the whole story
	out[0].hold = {
		[KEY.next]: was.turn,
		[KEY.features]: was.features,
		...out[0].hold
	};
	return out;

	function laid(
		id: string,
		seat: number,
		index: number,
		sent: Extract<Event, { kind: 'deployed' }> | null
	): Step {
		const yours = seat === t.me;
		const land = yours ? 0 : T.look;
		const parts: Part[] = [
			{ kind: 'reveal', at: land, keys: [KEY.tile(index)] },
			cue('marchwall.tile', seat, land + (yours ? 0 : 330))
		];
		const hold: Record<string, unknown> = { [KEY.tile(index)]: true };
		let ms = land + T.fall + 350;
		if (sent) {
			const key = KEY.out(sent);
			hold[key] = true;
			const go = land + T.fall;
			const arrives = yours ? 250 : go + T.walk;
			if (!yours)
				parts.push({
					kind: 'fly',
					at: go,
					from: [matAt(seat)],
					to: [spotAt(sent)],
					seat,
					img: t.root && followerHref(t.root, seat, jobOf(sent.piece)),
					bare: true
				});
			parts.push(
				{ kind: 'reveal', at: arrives, keys: [key] },
				cue('marchwall.follower', seat, arrives)
			);
			ms = arrives + 700;
		}
		return {
			id,
			seat,
			title: sent
				? does(seat, 'lay', `a tile and ${yours ? 'send' : 'sends'} a ${pieceName(sent.piece)}`)
				: does(seat, 'lay', 'a tile'),
			focus: [MAP],
			hold,
			parts,
			ms
		};
	}

	function scored(id: string, i: number, e: Scored): Step | null {
		const tiles = new Set(e.members.map((m) => m.tile)).size;
		const what = KIND_NAME[e.feature];
		const size = e.feature === 'town' || e.feature === 'road' ? `, ${plural(tiles, 'tile')}` : '';
		// at the end, a claim worth nothing has nothing to tell
		if (e.last && (!e.seats.length || !e.points)) return null;
		if (!e.seats.length)
			return {
				id,
				seat: null,
				title: `A ${what} is finished${size}`,
				sub: 'No one holds it, so it pays no one',
				focus: [MAP],
				parts: [
					{ kind: 'board', at: 0, ms: T.free, data: score(e, [], 0) },
					cue(`marchwall.${e.feature}`, was.turn, 0)
				],
				ms: T.free
			};

		const light = e.last ? T.lightLast : T.light;
		const each = e.last ? T.payLast : T.pay;
		const order = othersFirst(now.seats, t.me).filter((s) => e.seats.includes(s));
		const ticks = countUp(e.points, { tick: 'marchwall.point', per: 1 });
		const roll = ticks.at(-1)!.at;
		const pays = order.map((seat, n) => ({ seat, at: light + n * each }));
		const paid = light + order.length * each;
		const parts: Part[] = [
			cue(`marchwall.${e.feature}`, order.at(-1)!, 0),
			...pays.flatMap(({ seat, at }): Part[] => [
				{ kind: 'tag', at, seat, anchor: scoreAt(seat), text: `+${e.points}` },
				{
					kind: 'cue',
					at,
					cues: countUp(e.points, { tick: 'marchwall.point', per: 1 }, voice(seat)).map(
						(c) => c.cue
					)
				},
				{ kind: 'reveal', at: at + roll, keys: [KEY.pay(i, seat)] }
			])
		];
		const hold: Record<string, unknown> = Object.fromEntries(
			order.map((s) => [KEY.pay(i, s), e.points])
		);
		let ms = paid + (e.last ? 150 : 250);
		const home = e.returned;
		if (home.length) {
			hold[KEY.home(i)] = home;
			parts.push(
				...home.map((f, n): Part => ({
					kind: 'fly',
					at: paid + n * 110,
					from: [spotAt(f)],
					to: [matAt(f.seat)],
					seat: f.seat,
					img: t.root && followerHref(t.root, f.seat, jobOf(f.piece)),
					bare: true
				})),
				{ kind: 'reveal', at: paid + 40, keys: [KEY.home(i)] },
				cue('marchwall.home', home[0].seat, paid)
			);
			ms = paid + (home.length - 1) * 110 + T.flight + 150;
		}
		parts.push({ kind: 'board', at: 0, ms, data: score(e, pays, roll) });
		const on = home.length ? home : on10(e);
		const held = heldLine(
			on.map((f) => f.seat),
			t.me,
			t.who
		);
		const whose =
			e.seats.length > 1
				? `${capital(names(order, t.who))} share a ${what}`
				: `${order[0] === t.me ? 'Your' : `${t.who(order[0])}’s`} ${what}`;
		return {
			id,
			seat: order.at(-1)!,
			title: e.last
				? `${whose}${size}`
				: `${whose}${e.seats.length > 1 ? ',' : ' is'} finished${size}`,
			sub: `${count(on.map((f) => f.seat)).length > 1 ? `${held}: ` : ''}+${e.points}${e.seats.length > 1 ? ' each' : ''}`,
			focus: [MAP, ...order.map(matAt)],
			hold,
			parts: parts.sort((a, b) => a.at - b.at),
			ms
		};
	}

	/** The followers on a feature of the final count, which stay where they stand (R10.2). */
	function on10(e: Scored): Follower[] {
		const at = new Set(e.members.map(followerKey));
		return now.followers.filter((f) => at.has(followerKey(f)));
	}
}

const score = (e: Scored, pays: { seat: number; at: number }[], roll: number): Scene => ({
	kind: 'score',
	members: e.members,
	pays,
	points: e.points,
	roll
});

/** The end: a win for anyone ranked first. */
export const endCue = (outcome: Place[], me: number): Cue =>
	outcomeCue(outcome.find((p) => p.seat === me)?.rank === 1);
