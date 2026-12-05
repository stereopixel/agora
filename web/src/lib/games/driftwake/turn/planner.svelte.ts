/**
 * What follows from the move being put together (`hand.svelte.ts`) and the legal moves: taps,
 * targets, the prompt's buttons and the tiles. Call it while the table is set up.
 */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import type { Action, PrivateView, PublicView, Share, Shown } from '#lib/engine/driftwake.js';
import { answers, askedChooser } from '../asked.logic.js';
import { contract } from '../data.js';
import { describeMove } from '../draft.js';
import { TILE_HELP } from '../explain.js';
import { contractChoices } from '../moves.js';
import { ofType, playsOf } from '../plan.js';
import { promptButtons, seatVariants } from '../prompt.logic.js';
import { pickedCard, pickedCrew, pickedMerc, pickedSlot, pickedArmory } from './pending.js';
import {
	cardChoices,
	crewMove,
	crewTargets,
	faceOf,
	contractTargets,
	mercChoices,
	mercTargets,
	armoryMove,
	armoryTargets
} from './taps.js';
import { barButtons, type BarDoes } from './bar.js';
import { createHand } from './hand.svelte.js';
import { actionTiles } from './tiles.js';

export interface Env {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	busy: () => boolean;
	name: (seat: number) => string;
	play: (action: Action) => Promise<unknown>;
}

export type Planner = ReturnType<typeof createPlanner>;

export function createPlanner(env: Env) {
	const hand = createHand(env);
	const { send, press, stage, choose, again, clear } = hand;
	const pub = $derived(env.pub());
	const legal = $derived(env.legal());
	const me = $derived(env.me());
	const myMove = $derived(legal.length > 0 && !env.busy());
	const mine = $derived(pub?.players[me]);
	const run = $derived(pub?.run ?? null);
	const missionLeader = $derived(pub?.missionLeader === me);
	const onFloor = $derived(!!run && run.stage === 'play' && run.floor === me && myMove);
	const prompt = $derived(run?.prompts[0] ?? null);
	const myPrompt = $derived(!!prompt && prompt.seat === me && myMove);
	const face = (card: number) => faceOf(pub, env.priv(), card);

	function tapContract(slot: number) {
		const id = pub?.board[slot];
		if (!pub || id === null || id === undefined) return;
		if (again(pickedSlot(hand.draft), slot)) return;
		hand.drop();
		choose({
			title: contract(id).name,
			choices: contractChoices(legal, pub.phase, hand.mode, slot)
		});
	}
	function tapArmory(slot: number) {
		const a = armoryMove(legal, hand.mode, slot);
		if (a && !again(pickedArmory(hand.draft), slot)) stage(a);
	}
	function tapCrew(card: number) {
		const a = crewMove(legal, hand.mode, card);
		if (a && !again(pickedCrew(hand.draft), card)) stage(a);
	}
	function tapMerc(card: number) {
		const c = pub && mercChoices(pub, legal, card, face);
		if (!c || again(pickedMerc(hand.draft), card)) return;
		hand.drop();
		choose(c);
	}
	function tapCard(c: Shown) {
		if (!playsOf(legal, c.card).length || again(pickedCard(hand.draft), c.card)) return;
		hand.drop();
		choose(cardChoices(legal, c.card, c.face, face));
	}

	/** Choosers the table waits on (not opened by a tap). */
	const asked = $derived.by(() => {
		const priv = env.priv();
		return pub && priv && myMove
			? askedChooser({ pub, priv, mine, legal, prompt, myPrompt, faceOf: face })
			: null;
	});

	const terms = $derived({ proposals: pub?.proposals ?? [], name: env.name });
	const question = $derived(answers(asked));
	const buttons = $derived(
		asked ? question.buttons : pub && myMove ? promptButtons(legal, me, terms) : []
	);
	const variants = $derived(seatVariants(legal, me, env.name, terms));
	/** The move in hand, in words. */
	const move = $derived(
		hand.draft && pub
			? describeMove(
					{
						pub,
						me,
						name: env.name,
						face,
						objectives: env.priv()?.objectives ?? [],
						offered: ofType(legal, 'keepObjectives').map((a) => a.drop)
					},
					hand.draft.action
				)
			: null
	);
	const bar = $derived(
		legal.length
			? barButtons({
					confirm: move?.confirm ?? null,
					composing: hand.composing,
					offered: !!hand.offered,
					chooser: !!hand.chooser,
					legal,
					buttons,
					variants
				})
			: []
	);
	function act(b: BarDoes) {
		switch (b.do) {
			case 'press':
				return press(b.action);
			case 'undo':
				return void (hand.draft = null);
			case 'confirm':
				return void (hand.draft && send(hand.draft.action));
			case 'close':
				hand.composing = false;
				return clear();
			case 'compose':
				return hand.compose();
			case 'propose':
				return void (hand.offered && send({ type: 'propose', shares: hand.offered }));
			case 'choose':
				hand.draft = null;
				hand.chooser = b.chooser;
		}
	}

	const tiles = $derived.by((): ActionItem[] => {
		if (!pub || !mine) return [];
		const standing = actionTiles(
			{ pub, mine, legal, missionLeader, myMove, onFloor, busy: env.busy(), mode: hand.mode, face },
			{
				tapMode: (m) => {
					hand.drop();
					hand.composing = false;
					hand.mode = hand.mode === m ? null : m;
				},
				armoryMode: (m) => {
					hand.draft = null;
					hand.mode = hand.mode === m ? null : m;
				},
				noMode: () => (hand.mode = null),
				choose: (c) => {
					hand.composing = false;
					choose(c);
				}
			}
		);
		return standing.map((i) => ({ ...i, short: i.why ?? undefined, help: TILE_HELP[i.id] }));
	});

	const contracts = $derived(new Set(myMove && pub ? contractTargets(pub, legal, hand.mode) : []));
	const armory = $derived(new Set(myMove && pub ? armoryTargets(pub, legal, hand.mode) : []));
	const crew = $derived(new Set(myMove && pub ? crewTargets(pub, legal, hand.mode) : []));
	const merc = $derived(new Set(mercTargets(legal)));

	return {
		get draft() {
			return hand.draft;
		},
		get move() {
			return move;
		},
		/** Whether tapping the same thing again would send the move in hand. */
		get retap() {
			return [pickedSlot, pickedArmory, pickedCrew, pickedMerc, pickedCard].some(
				(f) => f(hand.draft) !== null
			);
		},
		get mode() {
			return hand.mode;
		},
		get composing() {
			return hand.composing;
		},
		/** The chooser shown: one you opened, else the one the table waits on. */
		get shown() {
			return hand.chooser ?? question.list;
		},
		/** The question you are asked, while it has ways to pick. */
		get asked() {
			return question.list;
		},
		get myMove() {
			return myMove;
		},
		get missionLeader() {
			return missionLeader;
		},
		get onFloor() {
			return onFloor;
		},
		/** The prompt bar's buttons. */
		get bar() {
			return bar;
		},
		/** What a turn always offers. */
		get tiles() {
			return tiles;
		},
		get targets() {
			return { contracts, armory, crew, merc };
		},
		get picked() {
			return {
				contract: pickedSlot(hand.draft),
				armory: pickedArmory(hand.draft),
				crew: pickedCrew(hand.draft),
				merc: pickedMerc(hand.draft),
				card: pickedCard(hand.draft)
			};
		},
		playable: (c: Shown) => myMove && playsOf(legal, c.card).length > 0,
		tapContract,
		tapArmory,
		tapCrew,
		tapMerc,
		tapCard,
		send,
		press,
		act,
		offer: (shares: Share[] | null) => (hand.offered = shares)
	};
}
