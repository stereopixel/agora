/** The cards in your hand as it draws them: development cards, or Ashfleet's progress cards. */
import { DEV_NAMES, type PrivateView } from '#lib/engine/emberholm.js';
import { PROGRESS_NAMES } from '#lib/engine/ashfleet.js';
import type { AshUi } from './ashfleet/controller.svelte.js';
import { cardWhy, type AshCtx } from './ashfleet/reasons.js';
import type { HeldCard } from './Hand.svelte';
import type { Hand } from './hand.svelte.js';
import { DEV_ART } from './panel.js';
import type { Tutor } from './tutor.svelte.js';

interface CardsCtx {
	priv: PrivateView;
	/** Set when the table plays Ashfleet. */
	ash: AshCtx | null;
	ashUi: AshUi;
	held: Hand;
	tutor: Tutor;
}

export function cardsOf({ priv, ash, ashUi, held, tutor }: CardsCtx): HeldCard[] {
	if (ash)
		return (priv.ashfleet?.held ?? []).map(({ card, kind }) => ({
			id: card,
			art: kind ?? 'back-science',
			name: kind ? PROGRESS_NAMES[kind] : '?',
			play: !cardWhy(ash, card, kind),
			onopen: kind ? () => (ashUi.viewing = { card, kind }) : undefined
		}));
	return priv.devs.map((d) => ({
		id: d.card,
		art: d.dev ? DEV_ART[d.dev] : 'back',
		name: d.dev ? DEV_NAMES[d.dev] : '?',
		play: held.playable(d),
		fresh: d.fresh,
		tut: d.dev ? `dev:${d.dev}` : undefined,
		onopen: d.dev ? () => tutor.guard('dev', d.dev!, () => (held.viewingDev = d.card)) : undefined
	}));
}
