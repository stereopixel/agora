/** Your hand's part of a plan: what a card tap does, the Edict being added to, and reading a card. */
import type { CardView, Column } from '#lib/engine/briarwood.js';
import { RULES, SUPPORTERS, cardOf } from '../data.js';
import { ofType } from '../plan.js';
import { handEnabled, handModeOf, tapHand, type HandContext, type Spending } from './hand.js';
import { readAction, readWhy } from './reading.js';
import { craftShare, isOpen } from './share.js';
import { Wanderer } from './wanderer.svelte.js';

export class Holder extends Wanderer {
	// ---- your hand -------------------------------------------------------------------------------

	discardNeed = $derived.by(() =>
		this.myPrompt?.type === 'discard' ? Math.max(0, this.hand.length - RULES.handLimit) : 0
	);
	keeping = $derived.by(() => {
		const s = this.setup;
		return s?.type === 'keep' && s.left.includes(this.me);
	});
	edicting = $derived.by(
		() =>
			this.faction === 'eyrie' &&
			this.stage?.type === 'dawn' &&
			this.stage.step === 1 &&
			this.myTurn
	);
	/** The uprising or stirring being planned. */
	spending = $derived.by((): Spending | null =>
		this.draft?.type === 'uprising' || this.draft?.type === 'stir' ? this.draft : null
	);
	/** How many supporters it takes (R8.4.1.II, R8.4.2.II), from the engine's offer for its glade. */
	spendCost = $derived.by(() => {
		const s = this.spending;
		if (!s) return 0;
		return ofType(this.legal, s.type).find((a) => a.glade === s.glade)?.supporters.length ?? 0;
	});
	trimNeed = $derived.by(() =>
		this.myPrompt?.type === 'trim' ? Math.max(0, this.pile.length - SUPPORTERS) : 0
	);
	purge = $derived.by(() =>
		this.myPrompt?.type === 'purge' ? ofType(this.legal, 'purge')[0] : undefined
	);
	handMode = $derived.by(() => handModeOf(this));
	#handContext(): HandContext {
		return {
			pub: this.pub,
			legal: this.legal,
			handMode: this.handMode,
			myPrompt: this.myPrompt,
			hand: this.hand,
			pile: this.pile,
			picks: this.picks,
			draft: this.draft,
			spending: this.spending,
			spendCost: this.spendCost,
			discardNeed: this.discardNeed,
			trimNeed: this.trimNeed,
			edictPlan: this.edictPlan,
			edictCard: this.edictCard,
			mill: this.mill,
			mode: this.mode,
			from: this.from,
			waiting: this.waiting
		};
	}
	handEnabled = (c: CardView) => handEnabled(this.#handContext(), c);
	onHand = (c: CardView) => {
		const patch = tapHand(this.#handContext(), c);
		if (patch.picks) this.picks = patch.picks;
		if ('draft' in patch) this.draft = patch.draft ?? null;
		if ('edictCard' in patch) this.edictCard = patch.edictCard ?? null;
		if (patch.edictPlan) this.edictPlan = patch.edictPlan;
		if ('waiting' in patch) this.waiting = patch.waiting ?? null;
		if (patch.reading) this.reading = patch.reading;
	};
	addToEdict = (column: Column) => {
		if (!this.edictCard) return;
		this.edictPlan = [...this.edictPlan, { ...this.edictCard, column }];
		this.edictCard = null;
	};
	takeFromEdict = (card: number) => {
		this.edictPlan = this.edictPlan.filter((p) => p.card !== card);
	};
	/** A card of yours that can be played or picked now: what the hand marks. */
	handLit = (c: CardView) => {
		if (!this.myTurn || this.busy) return false;
		if (this.handMode === 'read') return !!readAction(this.legal, c.card);
		return this.handEnabled(c);
	};
	/** The planned Edict cards, if the engine offers them (order aside). */
	edictLegal = $derived.by(
		() =>
			this.edictPlan.length > 0 &&
			ofType(this.legal, 'edict').some(
				(a) =>
					a.cards.length === this.edictPlan.length &&
					this.edictPlan.every((p) =>
						a.cards.some((x) => x.card === p.card && x.column === p.column)
					)
			)
	);

	// ---- reading a card --------------------------------------------------------------------------

	readDef = $derived.by(() => (this.reading?.face != null ? cardOf(this.reading.face) : undefined));
	readAction = $derived.by(() => (this.reading ? readAction(this.legal, this.reading.card) : null));
	readWhy = $derived.by(() =>
		readWhy({
			def: this.readDef,
			action: this.readAction,
			busy: this.busy,
			myTurn: this.myTurn,
			stage: this.stage,
			turn: this.turn,
			faction: this.faction,
			pub: this.pub
		})
	);
	/**
	 * Crafts at once, unless there is a choice of pieces to make first (R4.1.1). A dominance card
	 * changes how you win for good, so it waits to be confirmed.
	 */
	playRead = () => {
		const a = this.readAction;
		if (!a) return;
		if (a.type === 'activate' || a.type === 'coalition') {
			this.clear();
			this.draft = a;
			return;
		}
		if (a.type === 'craft' && this.pub) {
			const s = craftShare({ pub: this.pub, faction: this.faction, hand: this.hand }, a, () => {});
			if (s && isOpen(s)) {
				this.clear();
				this.draft = a;
				return;
			}
		}
		void this.send(a);
	};
}
