/**
 * One seat's turn as the table plans it: what can be tapped, what is picked, what Confirm would
 * send. The rules of each part are pure and tested beside this file; here they are wired to the
 * snapshot. Create it while a component initialises.
 */
import { untrack } from 'svelte';
import type { ActionItem } from '#lib/design/action.js';
import type { Action, Item, Minister, Move } from '#lib/engine/briarwood.js';
import { ITEM_NAME, SUIT_NAME, cardOf, isWanderer } from '../data.js';
import { describeDraft } from '../draft.js';
import { aidChoices, marchLimit, movable, ofType, otherTargets, turnSteps } from '../plan.js';
import { onlyGlade } from '../marks.js';
import {
	emptyPlan,
	forestsFor,
	targetsFor,
	tapForest,
	tapGlade,
	type TargetContext
} from '../targets.js';
import { actionTiles } from '../tiles/index.js';
import type { Mode, Share } from '../table.types.js';
import type { Say } from '../words.js';
import { Holder } from './holder.svelte.js';
import { nextLabel, pendingAction } from './pending.js';
import type { Env } from './seated.svelte.js';
import { shareFor, timberDraft } from './share.js';
import { riteChoices, ritesOf } from './rites.js';
import { offers } from './walk.js';
import { crusadeEnds } from '../riverfolk.js';
import type { Tile } from '../tiles/kit.js';
import type { BoardActs } from '../board-acts.js';
import { MINISTER_DOES, ministerItem } from '../ministers.js';
import { warriorPic } from '../symbols.js';
import { stepOf } from '../tiles/steps.js';

/** What each of the Vagabond's items is exhausted for (R9.5); a torch also for its own action. */
const USES: Partial<Record<Item, string[]>> = {
	boots: ['travel'],
	sword: ['battle'],
	torch: ['explore', 'lift', 'oddJobs', 'lieLow', 'instigate', 'scorch'],
	crossbow: ['strike'],
	hammer: ['repair']
};

export interface CardChoice {
	label: string;
	note?: string;
	run: () => void;
}

export class Planner extends Holder {
	constructor(env: () => Env, rehearse?: (planner: Planner) => void) {
		super(env);
		$effect(() => {
			if (!this.legal.length) this.clear();
		});
		// A busy table (reconnecting, a move on its way) leaves no mode behind: arm the step's own
		// again as soon as you can act, or its prompt would point at rings that aren't there.
		$effect(() => {
			if (this.legal.length && !this.env().busy)
				untrack(() => {
					if (!this.mode && !this.draft) this.#setDefaultMode();
				});
		});
		// The table moved on (a new prompt, a new step): drop a plan made for the old one.
		let key = '';
		$effect(() => {
			const next = this.pub ? `${this.pub.seq}` : '';
			if (next === key) return;
			key = next;
			untrack(() => {
				this.clear();
				this.#setDefaultMode();
				if (next && rehearse) rehearse(this);
			});
		});
		// Allies take at least as many hits as the items can't.
		$effect(() => {
			const options = this.allyOptions;
			const mode = this.itemMode;
			untrack(() => {
				if (mode === 'damage' && options.length && !options.includes(this.allyHits))
					this.allyHits = options[0];
			});
		});
	}

	/** Some steps have only one thing to do: start in it. */
	#setDefaultMode() {
		const { pub, stage, faction, setup, legal } = this;
		if (!pub || !this.myTurn) return;
		if (setup?.type === 'faction' && setup.faction === 'marquise' && pub.marquise?.dam !== null) {
			const next = pub.marquise?.toPlace[0];
			if (next) this.mode = `works-${next}`;
		}
		if (faction === 'alliance' && stage?.type === 'dawn') {
			const m = stage.step === 0 ? 'uprise' : 'stir';
			if (ofType(legal, m === 'uprise' ? 'uprising' : 'stir').length) this.mode = m;
		}
		if (isWanderer(faction) && stage?.type === 'dawn' && stage.step === 1 && !pub.prompts.length)
			this.mode = 'slink';
		if (setup?.type === 'faction' && faction === 'cult' && ofType(legal, 'placeCult').length)
			this.mode = 'placeCult';
		if (setup?.type === 'faction' && faction === 'company' && ofType(legal, 'placeCompany').length)
			this.mode = 'placeCompany';
		if (setup?.type === 'faction' && faction === 'duchy' && ofType(legal, 'placeDuchy').length)
			this.mode = 'placeDuchy';
		if (setup?.type === 'faction' && faction === 'corvid' && ofType(legal, 'placeCorvid').length)
			this.mode = 'placeCorvid';
		if (faction === 'corvid' && stage?.type === 'dawn' && ofType(legal, 'flip').length)
			this.mode = 'flip';
		// showing cards is all the Cult's Day starts with: the hand takes taps at once
		if (faction === 'cult' && this.now?.id === 'reveal' && ofType(legal, 'reveal').length)
			this.mode = 'reveal';
		// the prices stand as they are until you change one: Confirm can take them at once
		if (setup && ofType(legal, 'setPrices').length && pub.company)
			this.draft = { type: 'setPrices', prices: pub.company.prices };
		if (faction === 'eyrie' && stage?.type === 'day') {
			const col = this.turn?.todo[0]?.column;
			if (col) this.mode = `col-${col}`;
		}
	}

	/** Starts an action, or drops it on a second tap. */
	pick = (m: Mode) => {
		const same = this.mode === m;
		// the Edict's column is what must be done now: a second tap doesn't drop it
		if (same && m.startsWith('col-')) return;
		this.clear();
		if (same) return;
		this.mode = m;
		this.chose = true;
		if (m === 'oddJobs') this.pileTab = 'discard';
		// nothing to choose between: the only glade is picked for you
		const only = onlyGlade(this.targets, this.forests.size);
		if (only !== null) this.tap(only);
	};
	/** What could be done at the glade you tapped, one entry per action. */
	here = $derived.by((): ActionItem[] => {
		const { at, targetCtx } = this;
		return at === null || !targetCtx ? [] : this.#offeredAt(at);
	});
	#offeredAt(glade: number): ActionItem[] {
		const c = this.targetCtx;
		if (!c || !this.openTurn || this.mode || this.busy) return [];
		return this.tiles.filter(
			(t) => !t.why && targetsFor(c, { ...emptyPlan(), mode: t.id as Mode }).has(glade)
		);
	}
	/** A tap on a glade with no action in hand: offers what can be done there. False if nothing can. */
	lookAt = (glade: number): boolean => {
		if (this.at === glade) {
			this.at = null;
			return true;
		}
		if (!this.#offeredAt(glade).length) return false;
		this.at = glade;
		return true;
	};
	// ---- your faction's board, pressed -----------------------------------------------------------

	/** Presses something that stands for one or more actions: asks which, if several can be done. */
	pressAll = (title: string, ids: string[]) => {
		const can = this.tiles.filter((t) => ids.includes(t.id) && !t.why);
		if (this.which?.title === title || can.some((t) => t.on)) return this.cancel();
		if (can.length === 1) return can[0].onclick();
		this.clear();
		if (can.length) this.which = { title, ids: can.map((t) => t.id) };
	};
	whichTiles = $derived.by((): ActionItem[] =>
		this.which ? this.tiles.filter((t) => this.which!.ids.includes(t.id) && !t.why) : []
	);
	/** An item of the Vagabond's pressed in its Day: what it is exhausted for. */
	itemUse = (i: number): string[] => {
		const x = this.items[i];
		if (!x?.up || x.damaged || !this.openTurn || !this.myTurn) return [];
		const ids = USES[x.item] ?? [];
		return this.tiles.filter((t) => ids.includes(t.id) && !t.why).map((t) => t.id);
	};
	/** The Company may set its prices now: at the end of its setup, and at Dusk (RV11.6). */
	pricing = $derived.by(
		() =>
			this.myTurn &&
			this.faction === 'company' &&
			(ofType(this.legal, 'setPrices').length > 0 ||
				(this.stage?.type === 'dusk' && this.stage.step === 0 && !this.discardNeed))
	);
	prices = $derived.by((): [number, number, number] =>
		this.draft?.type === 'setPrices' ? this.draft.prices : (this.pub?.company?.prices ?? [1, 1, 1])
	);
	setPrice = (service: number, price: number) => {
		const next = this.prices.map((x, i) => (i === service ? price : x)) as [number, number, number];
		const same = next.every((x, i) => x === this.pub?.company?.prices[i]);
		this.draft = same && !this.setup ? null : { type: 'setPrices', prices: next };
	};
	/** A card shown this Day that a ritual can still use. */
	riteOpen = (card: number) => ofType(this.legal, 'ritual').some((a) => a.card === card);
	pressRevealed = (card: number) => {
		const same = this.waiting === card;
		this.clear();
		if (!same && this.riteOpen(card)) this.waiting = card;
	};
	/** What the card you tapped could do, when that is more than one thing. */
	cardChoices = $derived.by((): CardChoice[] => {
		const { pub, waiting: card, legal } = this;
		if (!pub || card === null) return [];
		const draft = (a: Action) => () => {
			this.waiting = null;
			this.draft = a;
		};
		if (this.mode === 'muster')
			return ofType(legal, 'muster')
				.filter((a) => a.card.card === card)
				.map((a) => ({ label: `In every ${SUIT_NAME[a.suit]} glade`, run: draft(a) }));
		if (this.mode === 'dominance')
			return ofType(legal, 'takeDominance')
				.filter((a) => a.pay.card === card)
				.map((a) => {
					const face = pub.available.find((x) => x.card === a.card)?.face;
					return { label: (face != null && cardOf(face)?.name) || 'A card', run: draft(a) };
				});
		return riteChoices(pub, legal, card).map((c) => ({
			label: c.label,
			note: c.note,
			run: () => {
				if (c.action) return draft(c.action)();
				this.clear();
				this.rite = card;
				this.mode = c.mode!;
				this.chose = true;
				const only = onlyGlade(this.targets, 0);
				if (only !== null) this.tap(only);
			}
		}));
	});
	/** What your faction's own board does when pressed. */
	acts = $derived.by((): BoardActs => {
		const quests = this.myTurn && this.now ? ofType(this.legal, 'quest') : [];
		const d = this.draft;
		return {
			of: (id) => (this.myTurn ? this.tilesNow.find((t) => t.id === id) : undefined),
			phone: !this.env().wide,
			chosen: !!d || this.chose || !!this.which || this.waiting !== null,
			minister: (m) =>
				this.myTurn
					? ministerItem(m, this.tilesNow, this.which?.title ?? null, this.pressAll)
					: null,
			revealed: {
				open: this.riteOpen,
				held: this.waiting ?? this.rite ?? (d?.type === 'ritual' ? d.card : null),
				press: this.pressRevealed
			},
			prices: this.pricing ? { now: this.prices, set: this.setPrice } : null,
			quest: {
				open: (card) => quests.some((a) => a.card === card),
				held: d?.type === 'quest' ? d.card : null,
				press: (card) => {
					const same = d?.type === 'quest' && d.card === card;
					this.clear();
					if (!same) this.draft = quests.find((a) => a.card === card) ?? null;
				}
			},
			plots: this.env().priv?.plots ?? []
		};
	});
	/** An item pressed in the Vagabond's Day: what it is exhausted for. */
	useItem = (i: number) => this.pressAll(ITEM_NAME[this.items[i].item], this.itemUse(i));
	crusadeEnds = $derived.by(() => crusadeEnds(this.legal, this.draft));

	/** Starts one of those actions, with the glade already picked. */
	doHere = (m: Mode) => {
		const glade = this.at;
		this.clear();
		this.mode = m;
		this.chose = true;
		if (glade !== null) this.tap(glade);
	};
	/** Back to where the action in hand starts, still doing it. */
	restart = () => {
		const m = this.mode;
		this.clear();
		this.mode = m;
		this.chose = true;
	};

	/** Drops the plan in hand, back to where this step starts. */
	cancel = () => {
		this.clear();
		this.#setDefaultMode();
	};

	/** Picking a faction or a character: choices too wide for the prompt on a phone. */
	choosing = $derived.by(
		() =>
			this.myTurn &&
			(ofType(this.legal, 'pick').length > 0 || ofType(this.legal, 'character').length > 0)
	);

	offers = $derived.by(() =>
		this.pub && this.myTurn && !this.draft
			? offers({
					pub: this.pub,
					legal: this.legal,
					mode: this.mode,
					from: this.from,
					name: this.env().name
				})
			: []
	);
	targetChoices = $derived.by(() =>
		this.draft && !this.crusadeEnds.length ? otherTargets(this.legal, this.draft) : []
	);

	// ---- sharing out -----------------------------------------------------------------------------

	timberDraft = $derived.by(() => (this.myTurn ? timberDraft(this.legal, this.timber) : null));
	share = $derived.by((): Share | null => {
		const pub = this.pub;
		if (!pub || !this.myTurn) return null;
		return shareFor(
			{ pub, faction: this.faction, hand: this.hand },
			this.draft,
			this.timberDraft,
			(g) => (this.timber = g),
			(a) => (this.draft = a)
		);
	});

	/** Further choices about the move in hand. */
	hasExtras = $derived.by(() => {
		if (!this.myTurn) return false;
		const d = this.draft;
		if (this.offers.length || this.share) return true;
		if (this.itemMode === 'damage' && this.allyOptions.length > 1) return true;
		if (!d) return false;
		if (this.targetChoices.length || this.companions.length || d.type === 'quest') return true;
		if (this.crusadeEnds.length) return true;
		return (
			d.type === 'aid' &&
			(['target', 'item', 'take'] as const).some((p) => aidChoices(this.legal, d, p).length > 1)
		);
	});
	/** A question with several answers, asked in the panel over the woods. */
	question = $derived.by(() => {
		const t = this.myPrompt?.type;
		if (!this.myTurn || this.draft) return null;
		if (this.cardChoices.length) return 'card';
		if (this.whichTiles.length) return 'which';
		if (this.here.length) return 'glade';
		// on a phone the Edict is on another tab: its columns come to the card instead
		if (this.edicting && this.edictCard && !this.env().wide) return 'column';
		return t === 'allies' || t === 'effects' || t === 'losses' || t === 'loot' ? t : null;
	});
	/** The panel over the woods is open: a question, or what the move in hand still needs. */
	dockOpen = $derived.by(() => !this.choosing && (!!this.question || this.hasExtras));
	dockTitle = $derived.by(() => {
		const d = this.draft;
		switch (this.question) {
			case 'glade':
				return `Glade ${(this.at ?? 0) + 1}: what do you do here?`;
			case 'which':
				return this.which!.title;
			case 'card': {
				const shown = [...this.hand, ...(this.pub?.cult?.revealed ?? [])];
				const face = shown.find((x) => x.card === this.waiting)?.face;
				return `${(face != null && cardOf(face)?.name) || 'This card'}: for what?`;
			}
			case 'column':
				return 'Add it to which column?';
			case 'allies':
				return 'Who fights beside you?';
			case 'effects':
				return 'Which cards do you use?';
			case 'losses':
				return 'What do you lose?';
			case 'loot':
				return 'Which card do you take?';
		}
		if (this.itemMode === 'damage') return 'Who takes the hits?';
		if (this.share) return this.share.label;
		if (this.mode === 'crusade' && this.offers.length) return 'Fight here, or tap where to go';
		if (this.offers.length) return this.tiles.find((t) => t.on)?.label ?? 'Pick one';
		if (this.crusadeEnds.length) return 'And when they get there?';
		if (this.targetChoices.length) return 'Against whom?';
		if (d?.type === 'aid') return 'What do you give, and take?';
		if (d?.type === 'quest') return 'Points or cards?';
		return 'Who comes along?';
	});

	// ---- the board -------------------------------------------------------------------------------

	birdCards = $derived.by(
		() =>
			new Set(
				(this.pub?.edict ?? [])
					.flatMap((c) => c.cards)
					.filter((c) => c.face !== null && cardOf(c.face)?.suit === 'bird')
					.map((c) => c.card)
			)
	);
	targetCtx = $derived.by((): TargetContext | null =>
		this.pub
			? {
					pub: this.pub,
					legal: !this.myTurn
						? []
						: this.rite === null
							? this.legal
							: ritesOf(this.legal, this.rite),
					prompt: this.myPrompt,
					faction: this.faction,
					birdCards: this.birdCards,
					me: this.me,
					plots: this.env().priv?.plots ?? []
				}
			: null
	);
	targets = $derived.by(() =>
		this.targetCtx ? targetsFor(this.targetCtx, this.plan) : new Set<number>()
	);
	forests = $derived.by(() =>
		this.targetCtx ? forestsFor(this.targetCtx, this.plan) : new Set<number>()
	);
	tap = (glade: number) => {
		if (!this.targetCtx) return;
		this.apply(tapGlade(this.targetCtx, this.plan, glade));
		this.#settle();
	};
	tapForest = (forest: number) => {
		if (!this.targetCtx) return;
		this.apply(tapForest(this.targetCtx, forest));
		this.#settle();
	};

	/** A move being planned can carry fewer warriors (1 up to all at its origin). */
	step = $derived.by((): Move | null => {
		const a = this.draft;
		if (a?.type === 'march') return a.moves[a.moves.length - 1];
		return a?.type === 'edictMove' || a?.type === 'bootmaker' || a?.type === 'raidMove'
			? a.step
			: null;
	});
	countMax = $derived.by(() => {
		const { step, pub, faction, draft } = this;
		if (!step || !pub || !faction) return 0;
		const before = draft?.type === 'march' ? draft.moves.slice(0, -1) : [];
		return movable(pub, faction, before, step.from);
	});
	setCount = (n: number) => {
		const { step: s, draft: d } = this;
		if (!s || !d) return;
		const step = { ...s, count: Math.max(1, Math.min(this.countMax, n)) };
		if (d.type === 'march') {
			this.moves = [...d.moves.slice(0, -1), step];
			this.draft = { type: 'march', moves: this.moves };
		} else if (d.type === 'edictMove' || d.type === 'bootmaker' || d.type === 'raidMove')
			this.draft = { ...d, step };
	};
	/** A march of two moves is taken back one at a time; anything else starts over. */
	undoStep = () => {
		if (this.draft?.type === 'march' && this.moves.length > 1) {
			this.moves = this.moves.slice(0, -1);
			this.draft = { type: 'march', moves: this.moves };
		} else {
			const keep = this.mode;
			this.clear();
			this.mode = keep;
		}
	};

	/** A move picked in one tap: held to be confirmed, or sent if you don't confirm moves. */
	choose = (a: Action) => {
		this.clear();
		this.draft = a;
		this.#settle();
	};
	/** With confirming off, a finished move goes at once; one with a choice still open waits. */
	#settle() {
		const d = this.draft;
		if (this.env().confirms || !d || this.hasExtras) return;
		if (d.type === 'march' && d.moves.length < marchLimit(this.faction)) return;
		if (d.type === 'placeCorvid' && d.glades.length < 3) return;
		if (d.type === 'bank' || d.type === 'sway' || d.type === 'expose') return;
		if (d.type === 'minister' && d.act?.type === 'bank') return;
		if (d.type === 'placeCompany' && d.glades.length < 4) return;
		if (d.type === 'reveal' || d.type === 'setPrices') return;
		void this.send(d);
	}

	// ---- what Confirm sends, and the actions -----------------------------------------------------

	tiles = $derived.by((): Tile[] =>
		this.pub
			? actionTiles({
					pub: this.pub,
					me: this.me,
					priv: this.env().priv,
					legal: this.legal,
					mode: this.mode,
					draft: this.draft,
					busy: this.busy,
					pick: this.pick,
					choose: this.choose
				})
			: []
	);
	/** The ministers who can act or be swayed now, for a phone's list. */
	ministers = $derived.by((): ActionItem[] =>
		(Object.keys(MINISTER_DOES) as Minister[]).flatMap((m) => {
			const item = this.acts.minister(m);
			return item && !item.why
				? [{ ...item, art: warriorPic('duchy', this.me), note: MINISTER_DOES[m] }]
				: [];
		})
	);
	/** The actions of this step of your turn alone, and what any step may allow. */
	tilesNow = $derived.by(() =>
		this.tiles.filter((t) => t.step === undefined || t.step === this.now?.id)
	);
	/** The step of your turn whose actions are out. */
	now = $derived.by(() => (this.pub ? stepOf(this.pub, this.me) : null));
	next = $derived.by(() => ofType(this.legal, 'next')[0]);
	nextLabel = $derived.by(() => nextLabel(this.stage, this.faction, this.pub));
	lordChoices = $derived.by(() => ofType(this.legal, 'lord'));
	pending = $derived.by(() =>
		pendingAction({
			myTurn: this.myTurn,
			draft: this.draft,
			items: this.itemMode ? { action: this.itemAction } : null,
			keeping: this.keeping,
			discardNeed: this.discardNeed,
			trimNeed: this.trimNeed,
			picks: this.picks,
			hand: this.hand,
			pile: this.pile,
			edict: this.edicting
				? { cards: this.edictPlan, ready: this.edictLegal && !this.edictCard }
				: null,
			timber: this.timberDraft
		})
	);
	/** The pending move in words and board marks. */
	move = $derived.by(() =>
		this.pub && this.pending
			? describeDraft(this.pending, {
					pub: this.pub,
					me: this.me,
					hand: this.hand,
					pile: this.pile,
					name: this.env().name
				})
			: null
	);
	/** Your own Day with nothing forced on you or waiting to be confirmed. */
	openTurn = $derived.by(
		() => !this.myPrompt && !this.draft && !this.choosing && !this.discardNeed && !this.trimNeed
	);
	steps = $derived.by(() =>
		this.pub?.phase.type === 'playing' && this.turn ? turnSteps(this.turn.stage) : []
	);
	/** The plan as it stands, for the prompt's words. */
	say = $derived.by((): Say | null =>
		this.pub
			? {
					pub: this.pub,
					legal: this.legal,
					faction: this.faction,
					stage: this.stage,
					turn: this.turn,
					myPrompt: this.myPrompt,
					mode: this.mode,
					doing: this.chose ? (this.tiles.find((t) => t.on)?.label ?? null) : null,
					draft: this.draft,
					move: this.move,
					from: this.from,
					moves: this.moves.length,
					mill: this.mill,
					wide: this.env().wide,
					fewer: !!this.step && this.countMax > 1,
					retap: this.targets.size > 0 || this.forests.size > 0,
					share: !!this.share,
					companions: this.companions.length,
					targetChoices: this.targetChoices.length,
					keeping: this.keeping,
					edicting: this.edicting,
					edictCard: !!this.edictCard,
					discardNeed: this.discardNeed,
					trimNeed: this.trimNeed,
					itemNeed: this.itemNeed,
					itemMode: this.itemMode,
					timber: this.timberDraft && !this.draft ? this.timberDraft.glades.length : null,
					spend: this.spending ? this.spendCost : 0,
					actionsLeft: this.now?.left ?? 0,
					step: this.now?.id ?? null
				}
			: null
	);
}
