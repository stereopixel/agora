/**
 * What the bar says at a Taproom table: the headline (your move, or who the table waits on) and the
 * hint under it. Pure.
 */
import { KIND_NAME, TILE_NAME, type Action, type PublicView } from '#lib/engine/taproom.js';
import { TURN_TRACK, bonusText, seatedOf } from './data.js';
import {
	buyable,
	fits,
	liftsLeft,
	loose,
	ofType,
	spilt,
	upgradable,
	worthImproving
} from './plan.js';
import type { Staged } from './planner.svelte.js';

export interface Ctx {
	pub: PublicView;
	me: number;
	legal: readonly Action[];
	busy: boolean;
	myMove: boolean;
	/** The planner's hand. */
	die: number | null;
	aiming: boolean;
	pick: number | null;
	staged: Staged | null;
	ways: Staged[] | null;
	collecting: boolean;
	/** Serving, with dice being moved. */
	moving?: boolean;
	/** The seats the table waits on, as "Ada and Basil". */
	others: string;
	name: (seat: number) => string;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "a, b or c"; past three, how many. */
function orList(names: readonly string[]): string {
	if (names.length > 3) return plural(names.length, 'thing');
	return names.length > 1
		? `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`
		: (names[0] ?? '');
}

/** Everything your Thalers and Beer reach now, as you'd say it. */
export function affordable(legal: readonly Action[]): string[] {
	return [
		...buyable(legal).map((k) => `a ${KIND_NAME[k]}`),
		...upgradable(legal).map((t) => `improving the ${TILE_NAME[t]}`),
		...(ofType(legal, 'recruit').length ? ['a guest'] : []),
		...(ofType(legal, 'nobles').length ? ['a Noble'] : [])
	];
}

/** "3 Thalers and 1 Beer". */
export const poolText = (thalers: number, beer: number) =>
	[thalers ? plural(thalers, 'Thaler') : '', beer ? `${beer} Beer` : '']
		.filter(Boolean)
		.join(' and ');

export function headline(c: Ctx): string {
	const { pub } = c;
	const p = pub.players[c.me];
	if (c.staged) return c.staged.text;
	if (c.ways) return `${c.ways[0].text.slice(0, -1)}: how do you pay?`;
	switch (pub.phase) {
		case 'bonus':
			return pub.turn === 8 ? 'Improve a tile for free' : 'Pick your bonus';
		case 'draw':
			return 'Keep them?';
		case 'draft':
			return c.pick === null ? 'Pick a die' : `Take the ${pub.coasters[c.me][c.pick]}?`;
		case 'plan': {
			if (c.aiming) return 'Which die goes there?';
			if (c.die !== null) return 'Where does it go?';
			const n = placeable(c);
			return n ? `${plural(n, 'die', 'dice')} to place` : 'Every die has its place';
		}
		case 'serve': {
			if (c.aiming) return 'Which die goes there?';
			if (c.die !== null) return 'Where does it go?';
			if (c.moving) return 'Move your dice';
			if (p.denied > 0) return 'Send a guest away?';
			if (c.collecting) return 'Collecting';
			const left = p.dice.filter((d) => d.at).length;
			if (left && worthImproving(c.legal, p).length) return 'Improve first, or collect the rest';
			if (left) return `Collect ${plural(left, 'die', 'dice')}`;
			return affordable(c.legal).length ? 'Time to spend' : 'All spent';
		}
		default:
			return 'Your move';
	}
}

/** Loose dice that still have a place. */
export function placeable(c: Pick<Ctx, 'pub' | 'me' | 'legal'>): number {
	const can = new Set(ofType(c.legal, 'place').map((a) => a.die));
	return loose(c.pub.players[c.me]).filter((d) => can.has(d.id)).length;
}

export function hint(c: Ctx): string {
	const { pub } = c;
	const p = pub.players[c.me];
	if (c.busy && !c.collecting) return '';
	if (c.staged) return c.staged.sub ?? '';
	if (c.ways) return 'Cards you give back leave your deck.';
	if (!c.myMove) return waitingHint(pub, c.me);
	switch (pub.phase) {
		case 'bonus':
			return pub.turn === 8
				? 'Tap a marked tile. No Noble comes with this one.'
				: 'The Moon gives everyone one of these two.';
		case 'draw':
			return p.counterGuests > 0
				? 'A Counter Guest leaves if you draw again.'
				: 'You have no Counter Guest left to redraw.';
		case 'draft': {
			if (c.pick === null) return 'Tap a die to see where it fits. The rest pass left.';
			const n = fits(p, pub.coasters[c.me][c.pick]).length;
			return `It fits ${plural(n, 'marked place')}.`;
		}
		case 'plan': {
			if (c.aiming) return 'Tap a marked die.';
			if (c.die !== null) return 'Tap a marked place.';
			const lifts = liftsLeft(p);
			return placeable(c)
				? `Tap a die, then its place.${lifts ? ` You can lift dice by ${lifts}.` : ''}`
				: 'Tap a placed die to move it, or start the evening.';
		}
		case 'serve': {
			if (c.aiming) return 'Tap a marked die.';
			if (c.die !== null) return 'Tap a marked place.';
			if (c.moving) return 'Tap a placed die to pick it up, then its new place.';
			if (p.denied > 0) return 'Tap a marked guest: the card leaves your deck for good.';
			const first = worthImproving(c.legal, p);
			if (first.length)
				return `The ${first.map((t) => TILE_NAME[t]).join(' and the ')} would pay more improved.`;
			if (p.dice.some((d) => d.at)) return 'Or tap a die to take it alone.';
			const can = affordable(c.legal);
			const lost = spilt(p);
			const lose = lost ? `Closing loses ${poolText(lost.thalers, lost.beer)}.` : '';
			return [can.length ? `You can afford ${orList(can)}.` : '', lose].filter(Boolean).join(' ');
		}
		default:
			return '';
	}
}

/** While the table waits on others: what you can still use the time for. */
export function waitingHint(pub: PublicView, me: number): string {
	const p = pub.players[me];
	switch (pub.phase) {
		case 'draft':
			return 'Everyone takes a die, then the coasters pass left.';
		case 'plan':
			return 'Serving starts once everyone is ready.';
		case 'serve':
			return p?.dice.length ? 'Your turn to serve comes round.' : 'Then a new evening starts.';
		case 'bonus':
			return TURN_TRACK[pub.turn - 1]?.text ?? '';
		default:
			return '';
	}
}

/** What another player is doing, under their name. */
export function seatStatus(
	pub: PublicView,
	seat: number,
	waiting: readonly number[]
): string | null {
	switch (pub.phase) {
		case 'bonus':
			return waiting.includes(seat) ? 'Choosing' : 'Chosen';
		case 'draw':
			return waiting.includes(seat) ? 'Looking at the guests' : 'Ready';
		case 'draft':
			return pub.picked[seat] ? 'Took a die' : 'Picking a die';
		case 'plan':
			return pub.ready[seat] ? 'Ready' : 'Placing dice';
		case 'serve':
			return pub.serving === seat ? 'Serving' : null;
		default:
			return null;
	}
}

/** A guest card in words: "needs a 4, pays 4". */
export function guestText(face: number): string {
	const s = seatedOf(face);
	if (!s) return '';
	const bonus = s.type === 'guest' && s.bonus.type !== 'none' ? `; now: ${bonusText(s.bonus)}` : '';
	return `needs a ${s.die}, pays ${plural(s.pay, 'Thaler')}, ${plural(s.vp, 'point')}${bonus}`;
}
