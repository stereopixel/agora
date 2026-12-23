/** What a card the Cult has shown can still be used for (RIVERFOLK.md RV10.5). Pure. */
import type { Action, PublicView } from '#lib/engine/briarwood.js';
import { SUIT_NAME, cardOf } from '../data.js';
import { ofType } from '../plan.js';
import type { Mode } from '../table.types.js';
import { gardenPoints } from './walk.js';

export interface Rite {
	label: string;
	note: string;
	/** A ritual with nothing more to pick. */
	action?: Action;
	/** Or the one whose glade comes next. */
	mode?: Mode;
}

export function riteChoices(pub: PublicView, legal: Action[], card: number): Rite[] {
	const face = pub.cult?.revealed.find((c) => c.card === card)?.face;
	const suit = face != null ? cardOf(face)?.suit : undefined;
	if (!suit) return [];
	const mine = ofType(legal, 'ritual').filter((a) => a.card === card);
	const of = (type: string) => mine.find((a) => a.ritual.type === type);
	const out: Rite[] = [];
	const name = SUIT_NAME[suit];
	if (of('build'))
		out.push({ label: 'Plant a garden', note: `a ${name} glade you rule`, mode: 'ritualBuild' });
	if (of('recruit'))
		out.push({ label: 'Recruit', note: `a warrior, ${name} glade`, mode: 'ritualRecruit' });
	const score = of('score');
	if (score) {
		const n = gardenPoints(pub, suit);
		out.push({
			label: `Score ${n}`,
			note: n ? 'spends the card' : 'too few gardens yet',
			action: score
		});
	}
	const give = of('sacrifice');
	if (give) out.push({ label: 'Sacrifice', note: 'spends it: +1 acolyte', action: give });
	return out;
}

/** The legal moves with rituals by any other card left out. */
export const ritesOf = (legal: Action[], card: number) =>
	legal.filter((a) => a.type !== 'ritual' || a.card === card);
