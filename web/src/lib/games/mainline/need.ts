/**
 * What a route still needs from a hand, space by space, and what would stop you having it at all.
 * Pure. `pay.ts` says how to pay once nothing is missing.
 */
import { COLOURS, type Card, type HandCard, type PublicView } from '#lib/engine/mainline.js';
import { cardsText, RULES } from './data.js';

export interface Space {
	colour: Card;
	/** You hold the card for it. */
	held: boolean;
}
export interface Need {
	spaces: Space[];
	/** The colour it counts with: the route's own, or the one you are closest with on a grey one. */
	colour: Card;
	/** Cards short, in words: "2 blue cards", "1 locomotive and 1 red card". Empty: nothing missing. */
	short: string;
}

/** The route's spaces, those your best cards cover first. */
export function needFor(hand: readonly HandCard[], route: number): Need {
	const r = RULES.routes[route];
	const count = (c: Card) => hand.filter((h) => h.colour === c).length;
	const most = COLOURS.reduce((a, b) => (count(b) > count(a) ? b : a));
	const colour = r.colour ?? most;
	const own = Math.min(count(colour), r.len - r.ferry);
	const locos = Math.min(count(null), r.len - own);
	// a ferry's locomotives come first: only a locomotive fills them
	const noLoco = Math.max(0, r.ferry - locos);
	const rest = r.len - own - locos - noLoco;
	const of = (c: Card, n: number, held: boolean): Space[] =>
		Array.from({ length: n }, () => ({ colour: c, held }));
	const cards = (n: number) =>
		r.colour || own ? `${n} ${colour} ${n === 1 ? 'card' : 'cards'}` : `${n} of one colour`;
	return {
		colour,
		spaces: [
			...of(colour, own, true),
			...of(null, locos, true),
			...of(null, noLoco, false),
			...of(colour, rest, false)
		],
		short: [...(noLoco ? [cardsText(null, noLoco)] : []), ...(rest ? [cards(rest)] : [])].join(
			' and '
		)
	};
}

/** Why no cards would do: built, closed, or too few trains. Null: it is only a matter of cards. */
export function barred(
	pub: PublicView,
	me: number,
	route: number,
	who: (seat: number) => string
): string | null {
	const r = RULES.routes[route];
	const owner = pub.owners[route];
	if (owner !== null) return `${owner === me ? 'You' : who(owner)} built it.`;
	if (pub.closed.includes(route))
		return 'Closed: with 2 or 3 players only one of a double route is built.';
	if (r.twin !== null && pub.owners[r.twin] === me)
		return 'You built the one beside it, and one player can’t have both.';
	const { trains } = pub.players[me];
	if (trains < r.len) return `It takes ${r.len} trains and you have ${trains} left.`;
	return null;
}

/**
 * What digging a tunnel risks, with what this payment leaves in your hand to meet it. `brief`: for
 * the two lines of a phone's bar.
 */
export function tunnelRisk(
	hand: readonly HandCard[],
	paid: readonly number[],
	brief = false
): string {
	const colour = hand.find((h) => paid.includes(h.card) && h.colour !== null)?.colour ?? null;
	const n = hand.filter(
		(h) => !paid.includes(h.card) && (h.colour === null || h.colour === colour)
	).length;
	const match = `each ${colour ? `${colour} or ` : ''}locomotive costs 1 more`;
	return brief
		? `Tunnel: 3 cards turn, ${match}. You’d have ${n || 'none'} left.`
		: `3 cards turn over, and ${match}. You’d have ${n || 'none'} left to pay with.`;
}
