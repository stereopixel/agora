/**
 * Sharing a cost out over glades: the mills that get timber, the lodges that recruit, the timber a
 * building takes, the crafting pieces a card uses. Pure.
 */
import type { Action, ActionOf, CardView, Faction, PublicView } from '#lib/engine/briarwood.js';
import { cardOf, isWanderer } from '../data.js';
import {
	arrangeCraft,
	buildingSlots,
	craftSlots,
	ofType,
	swapIn,
	timberSlots,
	withinSlots,
	type Slot
} from '../plan.js';
import type { Share } from '../table.types.js';

/** Dawn with less timber than mills (R6.4): the mills picked, or the first way offered. */
export function timberDraft(legal: Action[], picked: number[] | null): ActionOf<'timber'> | null {
	const first = ofType(legal, 'timber')[0];
	return first ? { type: 'timber', glades: picked ?? first.glades } : null;
}

export interface ShareContext {
	pub: PublicView;
	faction: Faction | null;
	hand: CardView[];
}

/** The crafting pieces a craft uses (R4.1.1). */
export function craftShare(
	c: ShareContext,
	a: ActionOf<'craft'>,
	set: (glades: number[]) => void
): Share | null {
	const { pub, faction } = c;
	const face = c.hand.find((x) => x.card === a.card)?.face;
	const cost = face != null ? cardOf(face)?.cost : undefined;
	if (!faction || isWanderer(faction) || !cost) return null;
	const slots = craftSlots(pub, faction);
	return {
		label: 'Crafting pieces to use',
		slots,
		picks: a.glades,
		fits: (g) => withinSlots(slots, g) && !!arrangeCraft(pub, cost, g),
		set: (g) => set(arrangeCraft(pub, cost, g) ?? a.glades)
	};
}

function within(
	label: string,
	slots: Slot[],
	picks: number[],
	set: (picks: number[]) => void
): Share {
	return { label, slots, picks, fits: (g) => withinSlots(slots, g), set };
}

/** Whether there is any other way to share it out. */
export const isOpen = (s: Share) => s.slots.some((x) => swapIn(s.picks, x.glade, s.fits));

/** The choice of pieces open on the move in hand; null when there is only one way. */
export function shareFor(
	c: ShareContext,
	draft: Action | null,
	timber: ActionOf<'timber'> | null,
	setTimber: (glades: number[]) => void,
	setDraft: (a: Action) => void
): Share | null {
	const a = draft;
	let s: Share | null = null;
	if (!a) {
		if (timber)
			s = within('Mills that get timber', buildingSlots(c.pub, 'mill'), timber.glades, setTimber);
	} else if (a.type === 'recruit')
		s = within('Lodges that recruit', buildingSlots(c.pub, 'lodge'), a.glades, (glades) =>
			setDraft({ ...a, glades })
		);
	else if (a.type === 'build')
		s = within('Timber to pay', timberSlots(c.pub, a.glade), a.timber, (t) =>
			setDraft({ ...a, timber: t })
		);
	else if (a.type === 'craft') s = craftShare(c, a, (glades) => setDraft({ ...a, glades }));
	return s && isOpen(s) ? s : null;
}
