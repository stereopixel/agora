/** What the bar says: where the game is and what to do. Pure. */
import type { PublicView } from '#lib/engine/colossi.js';
import { AGES, RULES } from './data.js';
import type { Deed } from './marks.js';

export interface Ctx {
	pub: PublicView;
	/** A card is picked. */
	picked: boolean;
	/** What you sent. */
	sent: Deed | null;
	/** You may act. */
	mine: boolean;
	/** Who gets the rest of your hand. */
	next: string;
	/** What a sale brings. */
	sale: number;
}

const DONE: Record<Deed, string> = {
	build: 'You build',
	raise: 'You raise a stage',
	sell: 'You sell a card'
};

export function headline(c: Ctx): string {
	if (c.pub.phase === 'sides') return c.mine ? 'Choose a side' : 'Your side is chosen';
	if (!c.mine) return c.sent ? DONE[c.sent] : 'You have chosen';
	return c.picked ? 'What will it be?' : 'Pick a card';
}

export function hint(c: Ctx): string {
	if (c.pub.phase === 'sides') return c.mine ? 'Everyone chooses at once.' : '';
	if (!c.mine) return 'Nobody sees it until everyone has chosen.';
	if (c.pub.pick === RULES.picks - 1) return 'The last pick: the other card is thrown away.';
	const rest = `The rest go to ${c.next}.`;
	return c.picked ? rest : `Build it, raise a stage or sell it for ${c.sale}. ${rest}`;
}

/** "Second age · card 3 of 6"; `brief`, on a phone: "Age 2 · 3/6". */
export const phaseText = (pub: PublicView, brief = false): string =>
	brief && pub.phase === 'pick'
		? `Age ${pub.age} · ${Math.min(pub.pick + 1, RULES.picks)}/${RULES.picks}`
		: pub.phase === 'pick'
			? `${AGES[pub.age - 1]} · card ${Math.min(pub.pick + 1, RULES.picks)} of ${RULES.picks}`
			: pub.phase === 'over'
				? 'Game over'
				: pub.age
					? AGES[pub.age - 1]
					: 'Setting up';
