/** The Vagabond's part of a plan: items picked in the satchel, and allies walking along. */
import { isWanderer, vagabondFor } from '../data.js';
import type { Allies } from '#lib/engine/briarwood.js';
import { allyOptions, itemAction, itemModeOf, itemNeed, itemOk, toggleItem } from './satchel.js';
import { Seated } from './seated.svelte.js';
import { companions, pawnGhost } from './walk.js';

export class Wanderer extends Seated {
	// ---- the Vagabond ----------------------------------------------------------------------------

	items = $derived.by(() => (this.pub ? vagabondFor(this.pub, this.faction)?.items : null) ?? []);
	itemMode = $derived.by(() =>
		isWanderer(this.faction) && this.myTurn
			? itemModeOf({ myPrompt: this.myPrompt, stage: this.stage, mode: this.mode })
			: null
	);
	allyOptions = $derived.by(() => allyOptions(this.legal));
	itemNeed = $derived.by(() => itemNeed(this.itemMode, this.legal, this.allyHits));
	itemOk = (i: number) => itemOk(this.itemMode, this.items[i]);
	onItem = (i: number) => {
		this.itemPicks = toggleItem(this.itemPicks, i, this.itemNeed);
	};
	itemAction = $derived.by(() =>
		itemAction(this.itemMode, this.itemPicks, this.itemNeed, this.items, this.allyHits)
	);

	companions = $derived.by(() => companions(this.legal, this.draft));
	bring = (allies: Allies | null) => {
		const a = this.draft;
		if (a?.type === 'travel' || a?.type === 'slink' || a?.type === 'bootwalk')
			this.draft = { ...a, allies };
	};
	pawnGhost = $derived.by(() => pawnGhost(this.draft));
}
