/**
 * What a tap on a card in your hand (or your supporters) does now: pick it for the question being
 * asked, plan a move with it, or open it to read. Pure.
 */
import type {
	Action,
	CardView,
	EdictAdd,
	Minister,
	Played,
	Plot,
	Prompt,
	PublicView
} from '#lib/engine/briarwood.js';
import { cardOf } from '../data.js';
import { ofType, toggleSupporter } from '../plan.js';
import { MINISTER_RANK, SWAY_CARDS, parseMinister, withCard } from '../underworld.js';
import type { Mode } from '../table.types.js';

export type HandMode =
	| 'read'
	| 'discard'
	| 'pile'
	| 'outcry'
	| 'keep'
	| 'ambush'
	| 'mend'
	| 'edict'
	| 'hawk'
	| 'aid'
	| 'coalition'
	| 'rally'
	| 'drill'
	| 'dominance'
	| 'reveal'
	| 'overtime'
	| 'spend'
	| 'bank'
	| 'sway'
	| 'muster'
	| 'expose';

/** The uprising or stirring being planned. */
export type Spending = Extract<Action, { type: 'uprising' | 'stir' }>;

export function handModeOf(c: {
	myTurn: boolean;
	discardNeed: number;
	spending: Spending | null;
	myPrompt: Prompt | null;
	keeping: boolean;
	edicting: boolean;
	mode: Mode | null;
	mill: number | null;
	draft?: Action | null;
	from?: number | null;
}): HandMode {
	if (!c.myTurn) return 'read';
	if (c.discardNeed) return 'discard';
	const p = c.myPrompt?.type;
	if (c.spending || p === 'purge' || p === 'trim') return 'pile';
	if (p === 'outcry') return 'outcry';
	if (c.keeping) return 'keep';
	if (p === 'ambush' || p === 'foil') return 'ambush';
	if (p === 'mend') return 'mend';
	if (c.edicting) return 'edict';
	const m = c.mode;
	const d = c.draft;
	if (
		d &&
		(d.type === 'raise' ||
			d.type === 'dig' ||
			d.type === 'clear' ||
			(d.type === 'minister' && d.act?.type === 'raise'))
	)
		return 'spend';
	if (parseMinister(m)?.kind === 'bank') return 'bank';
	if (m?.startsWith('sway-')) return 'sway';
	if (m === 'muster') return 'muster';
	if (m?.startsWith('expose-') && c.from != null) return 'expose';
	if (m === 'hawk' || m === 'aid' || m === 'coalition') return m;
	if (m === 'rally' || m === 'drill' || m === 'dominance' || m === 'reveal') return m;
	if (m === 'overtime' && c.mill !== null) return 'overtime';
	return 'read';
}

export interface HandContext {
	pub: PublicView | null;
	legal: Action[];
	handMode: HandMode;
	myPrompt: Prompt | null;
	hand: CardView[];
	/** The Alliance's supporters. */
	pile: CardView[];
	picks: number[];
	draft: Action | null;
	spending: Spending | null;
	/** How many supporters the planned uprising or stirring takes. */
	spendCost: number;
	discardNeed: number;
	trimNeed: number;
	edictPlan: EdictAdd[];
	mill: number | null;
	mode?: Mode | null;
	from?: number | null;
}

/** A card of yours with its face, ready to send. */
export function playedFrom(cards: CardView[], card: number): Played | null {
	const f = cards.find((c) => c.card === card)?.face;
	return f == null ? null : { card, face: f };
}

function serves(pub: PublicView | null, face: number | null, glade: number): boolean {
	const s = face !== null ? cardOf(face)?.suit : undefined;
	return s === 'bird' || s === pub?.glades[glade].suit;
}

export function handEnabled(c: HandContext, card: CardView): boolean {
	const { legal } = c;
	const id = card.card;
	switch (c.handMode) {
		case 'pile':
			if (c.myPrompt?.type === 'trim') return true;
			if (!c.spending) return false;
			return (
				c.spending.supporters.some((p) => p.card === id) ||
				serves(c.pub, card.face, c.spending.glade)
			);
		case 'outcry':
			return ofType(legal, 'outcry').some((a) => a.card === id);
		case 'rally':
			return ofType(legal, 'rally').some((a) => a.card === id);
		case 'drill':
			return ofType(legal, 'drill').some((a) => a.card.card === id);
		case 'dominance':
			return ofType(legal, 'takeDominance').some((a) => a.pay.card === id);
		case 'reveal':
			return card.face !== null && ofType(legal, 'reveal').length > 0;
		case 'spend':
			return !!c.draft && withCard(legal, c.draft, id) !== null;
		case 'bank':
		case 'sway':
			return card.face !== null;
		case 'muster':
			return ofType(legal, 'muster').some((a) => a.card.card === id);
		case 'expose':
			return card.face !== null && c.from != null && serves(c.pub, card.face, c.from);
		case 'discard':
		case 'keep':
			return true;
		case 'ambush':
			return ofType(legal, 'ambush').some((a) => a.card.card === id);
		case 'mend':
			return ofType(legal, 'mend').some((a) => a.card.card === id);
		case 'edict':
			return (
				c.edictPlan.length < 2 &&
				!c.edictPlan.some((p) => p.card === id) &&
				ofType(legal, 'edict').some((a) => a.cards.some((x) => x.card === id))
			);
		case 'hawk':
			return ofType(legal, 'hawk').some((a) => a.card.card === id);
		case 'aid':
			return ofType(legal, 'aid').some((a) => a.card === id);
		case 'coalition':
			return ofType(legal, 'coalition').some((a) => a.card === id);
		case 'overtime':
			return ofType(legal, 'overtime').some((a) => a.glade === c.mill && a.card.card === id);
		default:
			return card.face !== null;
	}
}

/** What a tap changes. */
export interface HandPatch {
	picks?: number[];
	draft?: Action | null;
	edictCard?: Played;
	reading?: CardView;
}

const toggled = (picks: number[], id: number, cap: number): HandPatch => {
	if (picks.includes(id)) return { picks: picks.filter((x) => x !== id) };
	return picks.length < cap ? { picks: [...picks, id] } : {};
};

export function tapHand(c: HandContext, card: CardView): HandPatch {
	const { legal } = c;
	const id = card.card;
	switch (c.handMode) {
		case 'pile': {
			if (c.myPrompt?.type === 'trim') return toggled(c.picks, id, c.trimNeed);
			const s = playedFrom(c.pile, id);
			const a = c.spending;
			return a && s
				? { draft: { ...a, supporters: toggleSupporter(a.supporters, s, c.spendCost) } }
				: {};
		}
		case 'outcry':
			return { draft: ofType(legal, 'outcry').find((a) => a.card === id) ?? null };
		case 'rally':
			return { draft: ofType(legal, 'rally').find((a) => a.card === id) ?? null };
		case 'drill':
			return { draft: ofType(legal, 'drill').find((a) => a.card.card === id) ?? null };
		case 'dominance': {
			// Another tap on the same card offers the next dominance card it can buy.
			const opts = ofType(legal, 'takeDominance').filter((a) => a.pay.card === id);
			const d = c.draft;
			const at = opts.findIndex((a) => d?.type === 'takeDominance' && a.card === d.card);
			return { draft: opts[(at + 1) % opts.length] ?? null };
		}
		case 'reveal': {
			// Cards pile up in one Reveal; a second tap on a card takes it back out.
			const have = c.draft?.type === 'reveal' ? c.draft.cards : [];
			const p = playedFrom(c.hand, id);
			if (!p) return {};
			const cards = have.some((x) => x.card === id)
				? have.filter((x) => x.card !== id)
				: [...have, p];
			return { draft: cards.length ? { type: 'reveal', cards } : null };
		}
		case 'spend': {
			const next = c.draft ? withCard(legal, c.draft, id) : null;
			return next ? { draft: next } : {};
		}
		case 'bank':
		case 'sway': {
			const mm = parseMinister(c.mode ?? null);
			const sway = c.mode?.startsWith('sway-') ? (c.mode.slice(5) as Minister) : null;
			const cap = sway ? SWAY_CARDS[MINISTER_RANK[sway]] : 99;
			const picks = toggled(c.picks, id, cap).picks ?? c.picks;
			const cards = picks.flatMap((x) => playedFrom(c.hand, x) ?? []);
			if (sway)
				return {
					picks,
					draft: cards.length === cap ? { type: 'sway', minister: sway, cards } : null
				};
			if (!mm) return {};
			return {
				picks,
				draft: cards.length
					? {
							type: 'minister',
							minister: mm.minister,
							copy: mm.copy,
							act: { type: 'bank', cards }
						}
					: null
			};
		}
		case 'muster': {
			// Another tap on the same Bird card offers its next suit.
			const opts = ofType(legal, 'muster').filter((a) => a.card.card === id);
			const d = c.draft;
			const at = opts.findIndex((a) => d?.type === 'muster' && a.suit === d.suit);
			return { draft: opts[(at + 1) % opts.length] ?? null };
		}
		case 'expose': {
			const p = playedFrom(c.hand, id);
			const plot = c.mode?.slice(7) as Plot;
			return p && c.from != null ? { draft: { type: 'expose', glade: c.from, card: p, plot } } : {};
		}
		case 'discard':
			return toggled(c.picks, id, c.discardNeed);
		case 'keep':
			return toggled(c.picks, id, 2);
		case 'ambush':
			return { draft: ofType(legal, 'ambush').find((a) => a.card.card === id) ?? null };
		case 'mend':
			return { draft: ofType(legal, 'mend').find((a) => a.card.card === id) ?? null };
		case 'edict': {
			const p = playedFrom(c.hand, id);
			return p ? { edictCard: p } : {};
		}
		case 'hawk':
			return { draft: ofType(legal, 'hawk').find((a) => a.card.card === id) ?? null };
		case 'aid': {
			// The engine takes a hidden card on trust, so only cards that match are offered.
			const opts = ofType(legal, 'aid').filter((a) => a.card === id);
			return { draft: opts.find((a) => a.take !== null) ?? opts[0] ?? null };
		}
		case 'coalition':
			return { draft: ofType(legal, 'coalition').find((a) => a.card === id) ?? null };
		case 'overtime':
			return {
				draft:
					ofType(legal, 'overtime').find((a) => a.glade === c.mill && a.card.card === id) ?? null
			};
		default:
			return { reading: card };
	}
}
