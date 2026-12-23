/** An offer as the shared card (`OfferFold.svelte`) needs it: who, to whom, who'd take it. */
export interface OpenOffer {
	id: number;
	from: number;
	to: number | null;
	takers: { seat: number }[];
	declined: number[];
}

export interface OfferFace {
	mine: boolean;
	/** Made to anyone. */
	open: boolean;
	/** Yours to answer. */
	toMe: boolean;
	title: string;
	/** What the maker gives, and what they ask for, in your words and the ringed seat's colour. */
	give: { word: string; seat: number };
	take: { word: string; seat: number };
}

/**
 * How an offer reads to you: its heading, and the word and colour on each side. You'd be the one
 * giving `take` when it's to you, or to anyone and not yours. Each side wears the colour its pieces
 * are ringed in on the board and hands (`lights.ts`): what leaves you in yours, what comes to you
 * in theirs.
 */
export function offerFace(
	o: Pick<OpenOffer, 'from' | 'to'>,
	me: number,
	who: (seat: number) => string
): OfferFace {
	const mine = o.from === me;
	const open = o.to === null;
	const toMe = o.to === me || (open && !mine);
	const title = open
		? mine
			? 'Your offer to anyone'
			: `${who(o.from)} offers anyone`
		: o.to === me
			? `${who(o.from)} offers you`
			: mine
				? `Your offer to ${who(o.to!)}`
				: `${who(o.from)} → ${who(o.to!)}`;
	return {
		mine,
		open,
		toMe,
		title,
		give: { word: toMe ? 'You get' : 'Gives', seat: mine ? me : o.from },
		take: {
			word: toMe ? 'You give' : 'For',
			seat: mine ? (o.to ?? me) : toMe ? me : (o.to ?? o.from)
		}
	};
}
