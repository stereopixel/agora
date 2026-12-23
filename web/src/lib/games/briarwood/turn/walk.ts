/**
 * The Vagabond's walks (the allies who could come, where the pawn would stand) and the ready-made
 * choices offered for a quest, a strike or a lift. Pure.
 */
import type { Action, ActionOf, Allies, PublicView, Spot, Suit } from '#lib/engine/briarwood.js';
import { FACTION_SHORT, SERVICE_NAME, SUIT_NAME, cardOf, questOf } from '../data.js';
import { ofType } from '../plan.js';
import { crusadeFights } from '../riverfolk.js';
import type { Mode } from '../table.types.js';

type Walk = ActionOf<'travel'> | ActionOf<'slink'> | ActionOf<'bootwalk'>;

export const isWalk = (a: Action | null): a is Walk =>
	a?.type === 'travel' || a?.type === 'slink' || a?.type === 'bootwalk';

/** The glade a planned walk goes to. */
const walkTo = (a: Action): number | null =>
	a.type === 'travel' || a.type === 'bootwalk'
		? a.to
		: a.type === 'slink' && 'glade' in a.to
			? a.to.glade
			: null;

const sameGlade = (a: Spot, g: number) => 'glade' in a && a.glade === g;

/** Allied warriors that could walk along with the planned move. */
export function companions(legal: Action[], draft: Action | null): Allies[] {
	if (!isWalk(draft)) return [];
	const to = walkTo(draft);
	if (to === null) return [];
	const walks =
		draft.type === 'slink'
			? ofType(legal, 'slink').filter((b) => sameGlade(b.to, to))
			: ofType(legal, draft.type).filter((b) => b.to === to);
	return walks.flatMap((b) => (b.allies ? [b.allies] : []));
}

export function pawnGhost(draft: Action | null): Spot | null {
	if (draft?.type === 'placeVagabond') return { forest: draft.forest };
	if (draft?.type === 'slink') return draft.to;
	const to = draft ? walkTo(draft) : null;
	return to === null ? null : { glade: to };
}

const questFace = (pub: PublicView, card: number) => {
	const f = pub.vagabond?.quests.find((c) => c.card === card)?.face;
	return f != null ? questOf(f) : undefined;
};

/** What a quest scores: one more than the quests of its suit already done (R9.5.5). */
export function questPoints(pub: PublicView, card: number): number {
	const q = questFace(pub, card);
	if (!q) return 0;
	const done = pub.vagabond?.done.filter(
		(c) => c.face !== null && questOf(c.face)?.suit === q.suit
	);
	return (done?.length ?? 0) + 1;
}

/** What scoring a suit's gardens gives now (RV10.5): by how many are on the map. */
export const GARDEN_POINTS = [0, 0, 2, 2, 3, 4];
export function gardenPoints(pub: PublicView, suit: Suit): number {
	const i = ['fox', 'rabbit', 'mouse'].indexOf(suit);
	return i < 0 ? 0 : GARDEN_POINTS[pub.cult?.gardens[i] ?? 0];
}

export interface Offer {
	label: string;
	action: Action;
}

/** Ready-made choices for the mode, shown before anything is drafted. */
export function offers(c: {
	pub: PublicView;
	legal: Action[];
	mode: Mode | null;
	/** Where the move in hand starts. */
	from?: number | null;
	name: (seat: number) => string;
}): Offer[] {
	// The Outcast is named before anything else the Cult does.
	if (ofType(c.legal, 'setOutcast').length)
		return ofType(c.legal, 'setOutcast').map((a) => ({ label: SUIT_NAME[a.suit], action: a }));
	switch (c.mode) {
		case 'crusade':
			return c.from == null
				? []
				: crusadeFights(c.legal, c.from).map((a) => ({
						label: `Fight ${c.name(a.defender ?? 0)} here`,
						action: a
					}));
		case 'ritualScore':
		case 'ritualSacrifice': {
			const want = c.mode === 'ritualScore' ? 'score' : 'sacrifice';
			return ofType(c.legal, 'ritual')
				.filter((a) => a.ritual.type === want)
				.map((a) => {
					const face = c.pub.cult?.revealed.find((x) => x.card === a.card)?.face;
					const d = face != null ? cardOf(face) : undefined;
					const pts = want === 'score' && d ? ` · ${gardenPoints(c.pub, d.suit)} points` : '';
					return { label: `${d?.name ?? 'A card'}${pts}`, action: a };
				});
		}
		case 'fund':
			return ofType(c.legal, 'fund')
				.filter((a) => a.deed.type === 'craft')
				.map((a) => {
					const d = a.deed;
					const face = d.type === 'craft' ? d.card.face : null;
					const card = face != null ? (cardOf(face)?.name ?? 'a card') : 'a card';
					const sold = d.type === 'craft' && d.export;
					return { label: sold ? `Export ${card}: a warrior` : `Craft ${card}`, action: a };
				});
		case 'fundDraw':
			return ofType(c.legal, 'fund')
				.filter((a) => a.deed.type === 'draw')
				.map((a) => ({ label: `${FACTION_SHORT[a.funds[0]]} fund`, action: a }));
		case 'buy':
			return ofType(c.legal, 'buy').map((a) => ({
				label: `${SERVICE_NAME[a.service]}${a.take !== null ? `: ${cardTake(c.pub, a.take)}` : ''}${a.items.length ? ` · ${a.items.length} items` : ''}`,
				action: a
			}));
		case 'quest':
			return ofType(c.legal, 'quest')
				.filter((a) => !a.draw)
				.map((a) => ({ label: questFace(c.pub, a.card)?.name ?? 'the quest', action: a }));
		case 'strike':
			return ofType(c.legal, 'strike').map((a) => {
				const f = c.pub.players[a.target]?.faction;
				return {
					label: `${f ? FACTION_SHORT[f] : ''} ${a.building ?? a.token ?? 'warrior'}`,
					action: a
				};
			});
		case 'instigate':
			return ofType(c.legal, 'instigate').map((a) => ({
				label: `${c.name(a.aggressor)} fights ${c.name(a.defender)}`,
				action: a
			}));
		case 'lift':
			return ofType(c.legal, 'lift').map((a) => ({ label: c.name(a.target), action: a }));
		default:
			return [];
	}
}

/** The name of a card taken from the Company's public hand. */
function cardTake(pub: PublicView, card: number): string {
	const face = pub.companyHand.find((c) => c.card === card)?.face;
	return face != null ? (cardOf(face)?.name ?? 'a card') : 'a card';
}
