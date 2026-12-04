/**
 * The Vagabond's walks (the allies who could come, where the pawn would stand) and the ready-made
 * choices offered for a quest, a strike or a lift. Pure.
 */
import type { Action, ActionOf, Allies, PublicView, Spot } from '#lib/engine/briarwood.js';
import { FACTION_SHORT, questOf } from '../data.js';
import { ofType } from '../plan.js';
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

export interface Offer {
	label: string;
	action: Action;
}

/** Ready-made choices for the mode, shown before anything is drafted. */
export function offers(c: {
	pub: PublicView;
	legal: Action[];
	mode: Mode | null;
	name: (seat: number) => string;
}): Offer[] {
	switch (c.mode) {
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
		case 'lift':
			return ofType(c.legal, 'lift').map((a) => ({ label: c.name(a.target), action: a }));
		default:
			return [];
	}
}
