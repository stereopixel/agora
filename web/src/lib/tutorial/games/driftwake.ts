/**
 * Scripted, strictly guided Driftwake tutorial ("Learn Driftwake").
 *
 * A 3-player Crew match (You vs. Ada & Ben) with a 5-Prestige tutorial target teaching every
 * core mechanic on the real Rust/WASM engine:
 * - HUD orientation (Ship Mat, Dispatch, Armory, Rivals)
 * - Secret Objectives (dropping 1 of 3 to keep 2 achievable goals)
 * - Running a Solo Contract (Flare Escape), Hazard Dice, Reactors (+2 Actions) & Shields
 * - Buying Phase: installing a Ship Part (Echo Plate) & hiring Crew (Hob Darrow)
 * - Claiming a met Objective (+1 Prestige)
 * - Negotiating as an Ally (accepting Ada's terms on Ghost Hulk & co-op execution)
 * - Staying at Base (observed on Ben's turn)
 * - Leading a 3-way Negotiation (Stranded Envoy), using Echo Plate + Hob Darrow, and claiming
 *   Grand Fleet to hit 5 Prestige and win!
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
import type { BotMove, TutorialDef, TutorialGoal, TutorialStep } from '../types.js';

export interface DriftwakeDraft {
	hasDraft: boolean;
	draftType: Action['type'] | null;
	composing: boolean;
	chooserOpen: boolean;
	pickedContract: number | null;
	pickedArmory: number | null;
	pickedCrew: number | null;
	pickedCard: number | null;
}

const EMPTY_HOW = {
	req: null,
	alt: false,
	die: null,
	dice: [],
	trash: null,
	cards: [],
	crew: null,
	ram: false
} as const;

const RANDOMS: number[] = [
	// Setup: 24 board draws (first 8 all have dice <= 2)
	// Slot 0: 12 (Flare Escape: Rescue, 1T 2S, 1 die -> 1P 3Cr)
	// Slot 1: 14 (Ghost Hulk: Survey, 3R 3D, 2 dice -> 1P 4Cr 1 Bonus)
	// Slot 2: 37 (Stranded Envoy: Rescue, 2S 2D, 2 dice -> 1P 2Cr 1 Bonus)
	12, 13, 35, 0, 0, 1, 1, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
	// Setup: 6 armory draws (slot 0 = Echo Plate id 8, cost 3 Cr)
	8, 1, 2, 6, 9, 11,
	// Setup: 12 first-mission-leader dice (lowest total wins: seat 0 rolls 0, seats 1 & 2 roll 8)
	0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 4, 4,

	// Turn 1 (You solo Flare Escape, slot 0): 1 hazard die -> face 2 (1 hazard)
	2,
	// Refill contract slot 0 after Flare Escape
	0,
	// Refill armory slot 0 after buying Echo Plate
	0,

	// Turn 2 (Ada + You on Ghost Hulk, slot 1): 2 hazard dice -> both 0 (safe)
	0, 0,
	// Refill contract slot 1 after Ghost Hulk
	0,

	// Turn 4 (You + Ada + Ben on Stranded Envoy, slot 2): 2 hazard dice -> both 0 (safe)
	0, 0,
	// Refill contract slot 2 after Stranded Envoy
	0
];

const SHUFFLES: number[][] = [
	// Seat 0 draw pile:
	// T1 hand: Reactor(0), Reactor(0), Thruster(1), Shield(2), Shield(2)
	// Next 5:  Reactor(0), Thruster(1), Damage1(3), Damage1(3), Miss(6)
	[0, 0, 1, 2, 2, 0, 1, 3, 3, 6],
	// Seat 1 (Ada) draw pile:
	// T2 hand: Reactor(0), Reactor(0), Damage1(3), Shield(2), Shield(2)
	// T4 hand: includes Damage1(3)
	[0, 0, 3, 2, 2, 0, 1, 1, 3, 6],
	// Seat 2 (Ben) draw pile:
	// T4 hand: includes Damage1(3)
	[0, 1, 1, 3, 2, 0, 2, 3, 0, 6],
	// CrewDeck (first 3 go to crewRow: Hob Darrow 104, Orla Fenn 101, Cipher 100)
	[104, 101, 100, 102, 103, 105],
	// Objectives deck (Seat 0: 222 Lone Rescuer, 221 Grand Fleet, 214 Turncoat)
	[222, 221, 214, 200, 201, 202, 203, 204, 205],
	// Seat 0 reshuffle: puts Hob Darrow(104), Shield(2), Reactor(0) into Turn 4 hand
	[0, 1, 104, 2]
];

const BOT_MOVES: BotMove<Action>[] = [
	// Keep Objectives (simultaneous)
	{ ply: 1, seat: 1, action: { type: 'keepObjectives', drop: 153 } },
	{ ply: 2, seat: 2, action: { type: 'keepObjectives', drop: 156 } },

	// Turn 2: Ada negotiates Ghost Hulk (slot 1) with You
	{ ply: 14, seat: 1, action: { type: 'negotiate', slot: 1 } },
	{
		ply: 15,
		seat: 1,
		action: {
			type: 'propose',
			shares: [
				{ seat: 1, prestige: 0, credits: 2, bonus: 1, dice: 1 },
				{ seat: 0, prestige: 1, credits: 2, bonus: 0, dice: 1 }
			]
		}
	},
	// After You accept (ply 16), Ada launches & plays 2 Reactors + 1 Damage 1, then passes to You
	{ ply: 17, seat: 1, action: { type: 'launch', id: 1, order: [1, 0] } },
	{
		ply: 18,
		seat: 1,
		action: {
			type: 'play',
			card: { card: 82, face: 0 },
			how: { ...EMPTY_HOW, dice: [], cards: [] }
		}
	},
	{
		ply: 19,
		seat: 1,
		action: {
			type: 'play',
			card: { card: 83, face: 0 },
			how: { ...EMPTY_HOW, dice: [], cards: [] }
		}
	},
	{
		ply: 20,
		seat: 1,
		action: { type: 'play', card: { card: 3, face: 3 }, how: { ...EMPTY_HOW, dice: [], cards: [] } }
	},
	{ ply: 21, seat: 1, action: { type: 'pass', to: 0 } },
	// After You finish Ghost Hulk & pass (ply 25), Ada takes her Bonus Crew and ends buying
	{ ply: 26, seat: 1, action: { type: 'bonusDeck', crew: true } },
	{ ply: 27, seat: 1, action: { type: 'bonusKeep', keep: true } },
	{ ply: 28, seat: 1, action: { type: 'done' } },

	// Turn 3: Ben stays at base
	{ ply: 29, seat: 2, action: { type: 'stayAtBase' } },
	{ ply: 30, seat: 2, action: { type: 'keepObjectives', drop: 159 } },
	{ ply: 31, seat: 2, action: { type: 'done' } },
	{ ply: 32, seat: 2, action: { type: 'done' } },

	// Turn 4: Ada & Ben accept Your proposal on Stranded Envoy (slot 2)
	{ ply: 35, seat: 1, action: { type: 'accept', id: 1 } },
	{ ply: 36, seat: 2, action: { type: 'accept', id: 1 } },
	// After You play Shield + Hob Darrow & pass (ply 40), Ada & Ben each play Damage 1 to finish
	{
		ply: 41,
		seat: 1,
		action: {
			type: 'play',
			card: { card: 33, face: 3 },
			how: { ...EMPTY_HOW, dice: [], cards: [] }
		}
	},
	{ ply: 42, seat: 1, action: { type: 'pass', to: 2 } },
	{
		ply: 43,
		seat: 2,
		action: {
			type: 'play',
			card: { card: 34, face: 3 },
			how: { ...EMPTY_HOW, dice: [], cards: [] }
		}
	},
	{ ply: 44, seat: 2, action: { type: 'pass', to: null } },
	// Ada claims her Bonus Crew card
	{ ply: 45, seat: 1, action: { type: 'bonusDeck', crew: true } },
	{ ply: 46, seat: 1, action: { type: 'bonusKeep', keep: true } },
	// After You claim Grand Fleet (ply 48), Ada & Ben submit empty claims -> game over!
	{ ply: 49, seat: 1, action: { type: 'claim', cards: [] } },
	{ ply: 50, seat: 2, action: { type: 'claim', cards: [] } }
];

const GOALS: TutorialGoal<PublicView>[] = [
	{
		id: 'upgrades',
		label: 'Install a Ship Part & hire Crew',
		progress: (pub, me) => {
			const p = pub.players[me];
			const parts = p?.shipParts.length ?? 0;
			const crew = p?.crew.length ?? 0;
			return {
				done: parts >= 1 && crew >= 1,
				detail: `${parts} part, ${crew} crew`
			};
		}
	},
	{
		id: 'objectives',
		label: 'Claim both secret Objectives',
		progress: (pub, me) => {
			const claimed = pub.players[me]?.claimed.length ?? 0;
			return { done: claimed >= 2, detail: `${claimed}/2` };
		}
	},
	{
		id: 'prestige',
		label: 'Reach 5 Prestige to win',
		progress: (pub, me) => {
			const pr = pub.players[me]?.prestige ?? 0;
			return { done: pr >= 5, detail: `${pr}/5` };
		}
	}
];

const STEPS: TutorialStep<PublicView, PrivateView, Action, DriftwakeDraft>[] = [
	// ---- INTRO & HUD ORIENTATION ---------------------------------------------------------------
	{
		id: 'welcome',
		kind: 'explain',
		title: 'Welcome to Driftwake',
		badge: 'First to 5 Prestige',
		body: 'In Driftwake, rival starship captains fly dangerous contracts—alone or by cutting deals with each other—and upgrade their ships along the way. For this quick tutorial, the first captain to 5 Prestige wins (full matches play to 10).',
		nextLabel: 'Let’s fly'
	},
	{
		id: 'hud-mat',
		kind: 'explain',
		title: 'Your Ship Mat',
		target: 'my-mat',
		body: 'Here is your ship: your 5-card hand, your Prestige and Credits (you start with 2 Cr), your installed Ship Parts, and your secret Objectives.'
	},
	{
		id: 'hud-dispatch',
		kind: 'explain',
		title: 'Contracts on the Dispatch',
		target: 'dispatch',
		body: 'Each turn the Mission Leader picks a Contract from the Dispatch. Every card shows the symbols required to succeed, how many Hazard Dice it rolls, and the Prestige, Credits, and Bonus cards it pays.'
	},
	{
		id: 'hud-armory',
		kind: 'explain',
		title: 'The Armory',
		target: 'armory',
		body: 'After running a contract, the Mission Leader can spend Credits in the Armory to install Ship Parts (permanent abilities + new cards for your deck) and hire specialist Crew.'
	},
	{
		id: 'hud-rivals',
		kind: 'explain',
		title: 'Your Rivals: Ada & Ben',
		target: 'rivals',
		body: 'Ada and Ben are competing for Prestige too—but tough contracts are easier together. You can click any rival’s panel at any time to inspect their ship.'
	},

	// ---- KEEP OBJECTIVES -----------------------------------------------------------------------
	{
		id: 'keep-obj',
		kind: 'action',
		title: 'Discard 1 of 3 Objectives',
		badge: '+1 Prestige each',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'choice-drop-152'),
		body: 'You’re dealt 3 secret Objectives and keep 2. Tap Turncoat to discard it (keeping Lone Rescuer and Grand Fleet), then confirm.',
		guard: {
			allowAction: (a) => a.type === 'keepObjectives' && a.drop === 152,
			nudge: 'Select Turncoat to discard, then confirm.'
		},
		completeWhen: ({ ply }) => ply >= 1
	},
	{
		id: 'keep-wait',
		kind: 'observe',
		title: 'Rivals pick their Objectives',
		body: 'Ada and Ben each discard one Objective. Because you won the opening roll, you are the first Mission Leader!',
		completeWhen: ({ pub }) => pub.phase === 'planning'
	},

	// ---- TURN 1: SOLO CONTRACT -----------------------------------------------------------------
	{
		id: 't1-solo',
		kind: 'action',
		title: 'Fly Flare Escape Solo',
		target: ({ draft }) =>
			draft?.hasDraft ? 'confirm' : draft?.chooserOpen ? 'choice-solo' : 'contract-0',
		body: 'Flare Escape is a Rescue needing 1 Thruster and 2 Shields—and your Lone Rescuer objective rewards finishing a Rescue alone! Tap Flare Escape, choose Go alone, and confirm.',
		guard: {
			allowAction: (a) => a.type === 'solo' && a.slot === 0,
			nudge: 'Tap Flare Escape (top-left contract), pick Go alone, and confirm.'
		},
		completeWhen: ({ ply }) => ply >= 4
	},
	{
		id: 't1-hazard-explain',
		kind: 'explain',
		title: 'Hazard Dice & Actions',
		badge: '1 Action + Reactors',
		target: 'contract-now',
		body: 'Your Hazard Die rolled 1 Hazard—unblocked hazard costs 1 Prestige at the end, but each Shield you play blocks 1 hazard AND counts toward Shield requirements! You start with 1 Action; Reactors cost 1 Action and grant +2 Actions.'
	},
	{
		id: 't1-reactor-1',
		kind: 'action',
		title: 'Play a Reactor (+2 Actions)',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-0'),
		body: 'Tap a Reactor in your hand and confirm to boost from 1 Action to 2 Actions.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 0,
			nudge: 'Play a Reactor from your hand first.'
		},
		completeWhen: ({ ply }) => ply >= 5
	},
	{
		id: 't1-reactor-2',
		kind: 'action',
		title: 'Play Your Second Reactor',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-0'),
		body: 'Play your second Reactor to reach 3 Actions—enough to play your Thruster and both Shields.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 0,
			nudge: 'Play your second Reactor from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 6
	},
	{
		id: 't1-thruster',
		kind: 'action',
		title: 'Play Thruster',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-1'),
		body: 'Play your Thruster to satisfy Flare Escape’s 1 Thruster requirement.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 1,
			nudge: 'Play Thruster from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 7
	},
	{
		id: 't1-shield-1',
		kind: 'action',
		title: 'Play Your First Shield',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-2'),
		body: 'Play a Shield—it immediately blocks your 1 rolled Hazard AND covers 1 of the 2 required Shields.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 2,
			nudge: 'Play a Shield from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 8
	},
	{
		id: 't1-shield-2',
		kind: 'action',
		title: 'Play Your Second Shield',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-2'),
		body: 'Play your second Shield to finish all of Flare Escape’s requirements!',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 2,
			nudge: 'Play your second Shield from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 9
	},
	{
		id: 't1-pass',
		kind: 'action',
		title: 'Finish the Contract',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-pass'),
		body: 'Every requirement is met and your hazard is blocked. Click Pass to complete Flare Escape for +1 Prestige and +3 Credits (5 Cr total).',
		guard: {
			allowAction: (a) => a.type === 'pass',
			nudge: 'Click Pass in the prompt bar to complete the contract.'
		},
		completeWhen: ({ ply }) => ply >= 10
	},

	// ---- TURN 1: BUYING PHASE & OBJECTIVE CLAIM ------------------------------------------------
	{
		id: 't1-buy-part',
		kind: 'action',
		title: 'Install Echo Plate (3 Cr)',
		badge: 'Ship Part +1 Shield',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'armory-0'),
		body: 'In the Buying Phase, spend 3 of your 5 Credits on Echo Plate in the Armory. Installing it adds a Shield card to your deck and lets you play your first Shield each contract without an Action!',
		guard: {
			allowAction: (a) => a.type === 'buyShipPart' && a.slot === 0,
			nudge: 'Tap Echo Plate (first Ship Part in the Armory) and confirm.'
		},
		completeWhen: ({ ply }) => ply >= 11
	},
	{
		id: 't1-buy-crew',
		kind: 'action',
		title: 'Hire Hob Darrow (2 Cr)',
		badge: 'Specialist Crew',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'crew-104'),
		body: 'Spend your last 2 Credits to hire Hob Darrow. Crew go into your discard pile and shuffle into your deck—Hob reduces Shield requirements by 1 and gives +1 Action or +1 Card!',
		guard: {
			allowAction: (a) => a.type === 'buyCrew',
			nudge: 'Tap Hob Darrow in the Crew row and confirm.'
		},
		completeWhen: ({ ply }) => ply >= 12
	},
	{
		id: 't1-buy-done',
		kind: 'action',
		title: 'Finish Buying',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-done'),
		body: 'Your Credits are well spent. Click Done buying to check your Objectives.',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Click Done buying in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 13
	},
	{
		id: 't1-claim',
		kind: 'action',
		title: 'Claim Lone Rescuer (+1 Prestige)',
		badge: '2 / 5 Prestige',
		target: ({ draft }) =>
			draft?.hasDraft ? 'confirm' : draft?.chooserOpen ? 'choice-claim' : 'btn-claim',
		body: 'You completed a Rescue alone, fulfilling Lone Rescuer! Claim it now for +1 Prestige (2 Prestige total).',
		guard: {
			allowAction: (a) => a.type === 'claim' && a.cards.length === 1,
			nudge: 'Claim your Lone Rescuer objective in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 14
	},

	// ---- TURN 2: NEGOTIATE & CO-OP WITH ADA ----------------------------------------------------
	{
		id: 't2-ada-propose',
		kind: 'observe',
		title: 'Ada Opens Negotiation',
		target: 'contract-now',
		body: 'Mission Leader passes clockwise to Ada. She selects Ghost Hulk (3 Reactor, 3 Damage) and proposes a partnership with you…',
		completeWhen: ({ ply }) => ply >= 16
	},
	{
		id: 't2-accept',
		kind: 'action',
		title: 'Accept Ada’s Deal',
		badge: 'Co-op Split',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-accept'),
		body: 'Ada offers you 1 Prestige and 2 Credits (with 1 Hazard Die) while she takes 2 Credits and the Bonus card. That’s a great deal—click Accept!',
		guard: {
			allowAction: (a) => a.type === 'accept',
			nudge: 'Click Accept in the prompt bar to join Ada on Ghost Hulk.'
		},
		completeWhen: ({ ply }) => ply >= 17
	},
	{
		id: 't2-ada-plays',
		kind: 'observe',
		title: 'Ada Starts the Mission',
		target: 'contract-now',
		body: 'Both Hazard Dice rolled safe! Ada plays 2 Reactors and 1 Damage, then passes the floor to you to finish the remaining 1 Reactor and 2 Damage.',
		completeWhen: ({ ply }) => ply >= 22
	},
	{
		id: 't2-reactor',
		kind: 'action',
		title: 'Play Reactor (+2 Actions)',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-0'),
		body: 'Now you hold the floor! Play Reactor to satisfy the last Reactor requirement and gain +2 Actions.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 0,
			nudge: 'Play Reactor from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 23
	},
	{
		id: 't2-dmg-1',
		kind: 'action',
		title: 'Play Damage 1',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-3'),
		body: 'Play a Damage 1 card toward the 2 remaining Damage.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 3,
			nudge: 'Play Damage 1 from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 24
	},
	{
		id: 't2-dmg-2',
		kind: 'action',
		title: 'Play Your Second Damage 1',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-3'),
		body: 'Play your second Damage 1 to complete Ghost Hulk together with Ada!',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 3,
			nudge: 'Play your second Damage 1 from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 25
	},
	{
		id: 't2-pass',
		kind: 'action',
		title: 'Complete Ghost Hulk',
		badge: '3 / 5 Prestige',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-pass'),
		body: 'Click Pass to finish the contract and collect your agreed share: +1 Prestige (now 3!) and +2 Credits.',
		guard: {
			allowAction: (a) => a.type === 'pass',
			nudge: 'Click Pass in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 26
	},
	{
		id: 't2-ada-wrap',
		kind: 'observe',
		title: 'Ada Claims Her Bonus',
		body: 'Ada draws her Bonus Crew card and wraps up her turn.',
		completeWhen: ({ ply }) => ply >= 29
	},

	// ---- TURN 3: BEN STAYS AT BASE -------------------------------------------------------------
	{
		id: 't3-ben-base',
		kind: 'observe',
		title: 'Ben Stays at Base',
		body: 'On Ben’s turn, he chooses Stay at Base—skipping a contract to refresh his Objectives and browse the Armory. Mission Leader returns to you!',
		completeWhen: ({ ply }) => ply >= 33
	},

	// ---- TURN 4: CLOSING STRETCH (GOAL TRACKER ACTIVE!) ----------------------------------------
	{
		id: 't4-negotiate',
		kind: 'action',
		showGoals: true,
		title: 'Lead a Grand Fleet on Stranded Envoy',
		badge: 'Goal: 5 Prestige',
		target: ({ draft }) =>
			draft?.hasDraft ? 'confirm' : draft?.chooserOpen ? 'choice-negotiate' : 'contract-2',
		body: 'You’re at 3 Prestige! Completing Stranded Envoy (2 Shield, 2 Damage) with BOTH Ada and Ben pays +1 Prestige AND triggers your Grand Fleet objective for +1 more—winning 5–0! Tap Stranded Envoy, pick Negotiate, and confirm.',
		guard: {
			allowAction: (a) => a.type === 'negotiate' && a.slot === 2,
			nudge: 'Tap Stranded Envoy (3rd contract on the top row), pick Negotiate, and confirm.'
		},
		completeWhen: ({ ply }) => ply >= 34
	},
	{
		id: 't4-propose',
		kind: 'action',
		title: 'Propose Terms to Both Allies',
		target: ({ draft }) => (draft?.composing ? 'terms' : 'propose-terms'),
		body: 'Click Propose terms, check BOTH Ada and Ben, keep 1 Prestige for yourself, and give Ada the 1 Bonus (split the 2 Credits & 2 Dice however you like—e.g. 1 Cr & 1 Die each). Then click Propose!',
		guard: {
			allowAction: (a) => {
				if (a.type !== 'propose') return false;
				const me = a.shares.find((s) => s.seat === 0);
				const ada = a.shares.find((s) => s.seat === 1);
				const ben = a.shares.find((s) => s.seat === 2);
				return !!me && !!ada && !!ben && me.prestige === 1 && ada.bonus === 1;
			},
			nudge:
				'Include both Ada and Ben, keep 1 Prestige for yourself, and give Ada the 1 Bonus, then click Propose.'
		},
		completeWhen: ({ ply }) => ply >= 35
	},
	{
		id: 't4-allies-accept',
		kind: 'observe',
		title: 'Ada & Ben Accept!',
		target: 'contract-now',
		body: 'Both allies like the deal and accept your terms.',
		completeWhen: ({ ply }) => ply >= 37
	},
	{
		id: 't4-launch',
		kind: 'action',
		title: 'Launch the Mission',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-launch'),
		body: 'Everyone is on board—click Launch to fly Stranded Envoy!',
		guard: {
			allowAction: (a) =>
				a.type === 'launch' &&
				a.order.length === 3 &&
				a.order[0] === 0 &&
				a.order[1] === 1 &&
				a.order[2] === 2,
			nudge: 'Click Launch in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 38
	},
	{
		id: 't4-shield-free',
		kind: 'action',
		title: 'Free Shield via Echo Plate!',
		badge: '0 Actions Spent',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'card-2'),
		body: 'Play a Shield from your hand—because you installed Echo Plate on Turn 1, your first Shield costs 0 Actions!',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 2,
			nudge: 'Play a Shield from your hand.'
		},
		completeWhen: ({ ply }) => ply >= 39
	},
	{
		id: 't4-hob-darrow',
		kind: 'action',
		title: 'Play Hob Darrow',
		badge: 'Crew Ability',
		target: ({ draft }) =>
			draft?.hasDraft ? 'confirm' : draft?.chooserOpen ? 'choice-play-alt' : 'card-104',
		body: 'Now play your hired Crew, Hob Darrow! His ability cuts the Shield requirement by 1—finishing all Shields for Stranded Envoy. Choose +1 Action and confirm.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 104,
			nudge: 'Tap Hob Darrow in your hand, choose an option, and confirm.'
		},
		completeWhen: ({ ply }) => ply >= 40
	},
	{
		id: 't4-pass',
		kind: 'action',
		title: 'Pass the Floor to Your Allies',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-pass'),
		body: 'All Shields are done! Click Pass to hand the floor to Ada and Ben so they can bring the 2 Damage.',
		guard: {
			allowAction: (a) => a.type === 'pass',
			nudge: 'Click Pass in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 41
	},
	{
		id: 't4-allies-finish',
		kind: 'observe',
		title: 'Ada & Ben Finish the Contract!',
		target: 'contract-now',
		body: 'Ada and Ben each play Damage 1 to complete Stranded Envoy! You earn +1 Prestige (now 4/5) and Ada takes her Bonus card.',
		completeWhen: ({ ply }) => ply >= 47
	},
	{
		id: 't4-buy-done',
		kind: 'action',
		title: 'Proceed to Objectives',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'btn-done'),
		body: 'Click Done buying to claim your winning Objective!',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Click Done buying in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 48
	},
	{
		id: 't4-claim-win',
		kind: 'action',
		title: 'Claim Grand Fleet for Victory!',
		badge: '5 / 5 Prestige',
		target: ({ draft }) =>
			draft?.hasDraft ? 'confirm' : draft?.chooserOpen ? 'choice-claim' : 'btn-claim',
		body: 'You completed a contract with every other captain as an ally—claim Grand Fleet for your 5th Prestige!',
		guard: {
			allowAction: (a) => a.type === 'claim' && a.cards.length === 1,
			nudge: 'Claim Grand Fleet in the prompt bar.'
		},
		completeWhen: ({ ply }) => ply >= 49
	},
	{
		id: 't4-finish',
		kind: 'observe',
		title: 'Final Scoring',
		body: 'Checking remaining claims and tallying final Prestige…',
		completeWhen: ({ pub }) => pub.phase === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'Victory — 5 to 0!',
		badge: 'Match Complete',
		target: 'my-mat',
		body: 'You reached 5 Prestige first by combining a Solo Rescue, Armory upgrades (Echo Plate & Hob Darrow), two negotiated alliances, and both secret Objectives. In a full match, captains race to 10 Prestige—good luck out in the drift!',
		nextLabel: 'Finish'
	}
];

export const driftwakeTutorial: TutorialDef<PublicView, PrivateView, Action, DriftwakeDraft> = {
	id: 'driftwake-basics',
	game: 'driftwake',
	title: 'Learn Driftwake',
	summary:
		'Fly a solo contract, block hazard dice, install ship parts, hire crew, negotiate co-op deals, and claim secret objectives to win.',
	duration: '6 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Ben'],
	dock: { coach: 'bottom-right', goals: 'mid-right' },
	config: { noBigContracts: false, winPrestige: 5 },
	script: { shuffles: SHUFFLES, randoms: RANDOMS },
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: GOALS,
	learned: [
		'Reactors grant +2 Actions so you can chain multiple cards in one contract.',
		'Shields both block rolled Hazard Dice (preventing Prestige loss) and meet Shield requirements.',
		'Install Ship Parts and hire Crew in the Armory to grow your deck and unlock abilities.',
		'Negotiate fair splits of Prestige, Credits, Bonus cards, and Hazard Dice on tough co-op contracts.',
		'Fulfill secret Objectives for bonus Prestige—first captain to 10 Prestige in a full match wins!'
	]
};
