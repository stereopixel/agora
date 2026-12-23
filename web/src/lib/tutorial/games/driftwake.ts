/**
 * Driftwake interactive tutorial, "Learn Driftwake": a scripted race to 5 Prestige against Ada
 * and Ben, on the real engine.
 * - Turn 1: a contract alone (hazard, Actions, Shields), then the Armory and a claimed objective.
 * - Turn 2: Ada shares a contract with you. Turn 3: Ben stays at base.
 * - Turn 4: you share one with both, and your second objective wins it.
 * Each step names one thing to do and why, and points at it.
 */
import type { Action, PrivateView, PublicView, Share } from '#lib/engine/driftwake.js';
import type { BotMove, StepContext, TutorialDef, TutorialGoal, TutorialStep } from '../types.js';

/** What the learner has in hand at the table (`Planner`). */
export interface DriftwakeDraft {
	hasDraft: boolean;
	draftType: Action['type'] | null;
	/** The slot or card tapped, whose moves are in the bar. */
	pickedContract: number | null;
	pickedArmory: number | null;
	pickedCrew: number | null;
	pickedCard: number | null;
	chooserOpen: boolean;
	/** The terms put together so far. */
	shares: Share[] | null;
}

type Ctx = StepContext<PublicView, PrivateView, DriftwakeDraft>;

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
		label: 'Buy a part, hire crew',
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
		label: 'Claim both objectives',
		progress: (pub, me) => {
			const claimed = pub.players[me]?.claimed.length ?? 0;
			return { done: claimed >= 2, detail: `${claimed}/2` };
		}
	},
	{
		id: 'prestige',
		label: 'Reach 5 Prestige',
		progress: (pub, me) => {
			const pr = pub.players[me]?.prestige ?? 0;
			return { done: pr >= 5, detail: `${pr}/5` };
		}
	}
];

/** A card to play: tapped once it waits for the confirm. */
const card =
	(face: number) =>
	({ draft }: Ctx) =>
		draft?.hasDraft ? 'confirm' : `card-${face}`;

const STEPS: TutorialStep<PublicView, PrivateView, Action, DriftwakeDraft>[] = [
	{
		id: 'welcome',
		kind: 'explain',
		title: 'Welcome to Driftwake',
		body: 'You captain a starship for hire. Fly contracts, alone or with rivals, and be first to 5 Prestige. A full game goes to 10.',
		nextLabel: "Let's fly"
	},
	{
		id: 'hand',
		kind: 'explain',
		title: 'Your hand',
		target: 'my-hand',
		body: 'These five cards are your crew at work. Everything a card does is written on it.'
	},
	{
		id: 'keep-obj',
		kind: 'action',
		title: 'Keep two objectives',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'choice-drop-152'),
		body: 'Each objective you meet is worth 1 Prestige, and only you can see them. Put Turncoat back.',
		guard: {
			allowAction: (a) => a.type === 'keepObjectives' && a.drop === 152,
			nudge: 'Put Turncoat back, then confirm.'
		},
		completeWhen: ({ ply }) => ply >= 1
	},
	{
		id: 'keep-wait',
		kind: 'observe',
		title: 'Everyone chooses',
		body: 'Ada and Ben choose theirs. You rolled lowest, so you are the first Mission Leader.',
		completeWhen: ({ pub }) => pub.phase === 'planning'
	},
	{
		id: 'contracts',
		kind: 'explain',
		title: 'Contracts',
		target: 'dispatch',
		body: 'Each one shows the symbols it needs, its yellow hazard dice, and what it pays: Prestige and Credits.'
	},
	{
		id: 't1-solo',
		kind: 'action',
		title: 'Take Flare Escape alone',
		target: ({ draft }) => (draft?.pickedContract === 0 ? 'btn-solo' : 'contract-0'),
		body: 'It needs 1 Thruster and 2 Shields, all in your hand. Doing it alone also meets your objective. Tap it, then take it alone.',
		guard: {
			allowAction: (a) => a.type === 'solo' && a.slot === 0,
			nudge: 'Tap Flare Escape, the first contract, then take it alone.'
		},
		completeWhen: ({ ply }) => ply >= 4
	},
	{
		id: 't1-hazard',
		kind: 'explain',
		title: 'Actions and hazard',
		target: 'lane-0',
		body: 'You have 1 Action, and each card costs 1. Your die rolled 1 hazard: leave it unblocked and you lose 1 Prestige.'
	},
	{
		id: 't1-reactor-1',
		kind: 'action',
		title: 'Play a Reactor',
		target: card(0),
		body: 'It costs 1 Action and gives 2, so you can keep playing.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 0,
			nudge: 'Play a Reactor first.'
		},
		completeWhen: ({ ply }) => ply >= 5
	},
	{
		id: 't1-reactor-2',
		kind: 'action',
		title: 'And the other',
		target: card(0),
		body: 'That makes 3 Actions: enough for the three cards this contract needs.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 0,
			nudge: 'Play your second Reactor.'
		},
		completeWhen: ({ ply }) => ply >= 6
	},
	{
		id: 't1-thruster',
		kind: 'action',
		title: 'Play the Thruster',
		target: card(1),
		body: 'The contract fills up as you play what it needs. A Thruster also draws 2 cards.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 1,
			nudge: 'Play the Thruster.'
		},
		completeWhen: ({ ply }) => ply >= 7
	},
	{
		id: 't1-shield-1',
		kind: 'action',
		title: 'Play a Shield',
		target: card(2),
		body: 'It counts for the contract and blocks your hazard too.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 2,
			nudge: 'Play a Shield.'
		},
		completeWhen: ({ ply }) => ply >= 8
	},
	{
		id: 't1-shield-2',
		kind: 'action',
		title: 'Play the second Shield',
		target: card(2),
		body: 'That is everything Flare Escape needs.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 2,
			nudge: 'Play your second Shield.'
		},
		completeWhen: ({ ply }) => ply >= 9
	},
	{
		id: 't1-pass',
		kind: 'action',
		title: 'Finish',
		target: 'btn-done',
		body: 'Nothing more to play. Say you are done and collect your pay.',
		guard: {
			allowAction: (a) => a.type === 'pass',
			nudge: 'Press Done.'
		},
		completeWhen: ({ ply }) => ply >= 10
	},
	{
		id: 't1-buy-part',
		kind: 'action',
		title: 'Buy a ship part',
		badge: '3 Credits',
		target: ({ draft }) => (draft?.pickedArmory === 0 ? 'btn-buyShipPart' : 'armory-0'),
		body: 'The Mission Leader may shop. Echo Plate makes your first Shield in each contract free. Tap it, then buy it.',
		guard: {
			allowAction: (a) => a.type === 'buyShipPart' && a.slot === 0,
			nudge: 'Tap Echo Plate, the first part, then buy it.'
		},
		completeWhen: ({ ply }) => ply >= 11
	},
	{
		id: 't1-buy-crew',
		kind: 'action',
		title: 'Hire Hob Darrow',
		badge: '2 Credits',
		target: ({ draft }) => (draft?.pickedCrew != null ? 'btn-buyCrew' : 'crew-104'),
		body: 'Crew join your deck and turn up in later hands. Spend your last 2 Credits on Hob.',
		guard: {
			allowAction: (a) => a.type === 'buyCrew',
			nudge: 'Tap Hob Darrow, then hire them.'
		},
		completeWhen: ({ ply }) => ply >= 12
	},
	{
		id: 't1-buy-done',
		kind: 'action',
		title: 'Done buying',
		target: 'btn-done',
		body: 'Your Credits are spent.',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Press Done.'
		},
		completeWhen: ({ ply }) => ply >= 13
	},
	{
		id: 't1-claim',
		kind: 'action',
		title: 'Claim Lone Rescuer',
		badge: '+1 Prestige',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'choice-claim'),
		body: 'You completed a Rescue alone. Claim it now: next turn it would have to be met again.',
		guard: {
			allowAction: (a) => a.type === 'claim' && a.cards.length === 1,
			nudge: 'Claim Lone Rescuer.'
		},
		completeWhen: ({ ply }) => ply >= 14
	},
	{
		id: 't2-ada',
		kind: 'observe',
		title: 'Ada leads now',
		target: 'contract-now',
		body: 'She picks a contract too big for one ship and offers you a share.',
		completeWhen: ({ ply }) => ply >= 16
	},
	{
		id: 't2-accept',
		kind: 'action',
		title: "Agree to Ada's terms",
		target: 'btn-accept',
		body: 'You get 1 Prestige and 2 Credits, and carry 1 of the 2 dice. The answer is on the terms themselves.',
		guard: {
			allowAction: (a) => a.type === 'accept',
			nudge: "Press Agree on Ada's terms."
		},
		completeWhen: ({ ply }) => ply >= 17
	},
	{
		id: 't2-ada-plays',
		kind: 'observe',
		title: 'Ada plays first',
		target: 'contract-now',
		body: 'Both dice came up empty. Ada plays what they can, then it is your turn.',
		completeWhen: ({ ply }) => ply >= 22
	},
	{
		id: 't2-reactor',
		kind: 'action',
		title: 'Play your Reactor',
		target: card(0),
		body: 'The contract still needs one, and you need the Actions.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 0,
			nudge: 'Play a Reactor.'
		},
		completeWhen: ({ ply }) => ply >= 23
	},
	{
		id: 't2-dmg-1',
		kind: 'action',
		title: 'Play Damage 1',
		target: card(3),
		body: 'Two Damage to go.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 3,
			nudge: 'Play Damage 1.'
		},
		completeWhen: ({ ply }) => ply >= 24
	},
	{
		id: 't2-dmg-2',
		kind: 'action',
		title: 'And another',
		target: card(3),
		body: 'This one finishes the contract.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 3,
			nudge: 'Play your other Damage 1.'
		},
		completeWhen: ({ ply }) => ply >= 25
	},
	{
		id: 't2-pass',
		kind: 'action',
		title: 'Collect your share',
		target: 'btn-done',
		body: 'Everyone is paid as agreed.',
		guard: {
			allowAction: (a) => a.type === 'pass',
			nudge: 'Press Done.'
		},
		completeWhen: ({ ply }) => ply >= 26
	},
	{
		id: 't2-wrap',
		kind: 'observe',
		title: 'Ada finishes',
		body: 'Ada takes a bonus card, a free crew member, and ends the turn.',
		completeWhen: ({ ply }) => ply >= 29
	},
	{
		id: 't3-ben',
		kind: 'observe',
		title: 'Ben stays at base',
		body: 'A captain with no good contract can stay in: new objectives, 1 Credit, then the Armory.',
		completeWhen: ({ ply }) => ply >= 33
	},
	{
		id: 't4-negotiate',
		kind: 'action',
		showGoals: true,
		title: 'Lead one with both',
		target: ({ draft }) => (draft?.pickedContract === 2 ? 'btn-negotiate' : 'contract-2'),
		body: 'You have 3 of 5. Stranded Envoy pays 1, and flying it with everyone meets Grand Fleet for 1 more. Tap it, then share it.',
		guard: {
			allowAction: (a) => a.type === 'negotiate' && a.slot === 2,
			nudge: 'Tap Stranded Envoy, the third contract, then share it.'
		},
		completeWhen: ({ ply }) => ply >= 34
	},
	{
		id: 't4-propose',
		kind: 'action',
		title: 'Share out the pay',
		target: ({ draft }) => {
			const has = (seat: number) => draft?.shares?.find((s) => s.seat === seat);
			if (!has(1)?.bonus) return 'terms-cell-1-bonus';
			return has(2) ? 'send-propose' : 'terms-ally-2';
		},
		body: 'You keep whatever you do not give away. Give Ada the bonus card, bring Ben along, then propose.',
		guard: {
			allowAction: (a) => {
				if (a.type !== 'propose') return false;
				const of = (seat: number) => a.shares.find((s) => s.seat === seat);
				return of(0)?.prestige === 1 && of(1)?.bonus === 1 && !!of(2);
			},
			nudge: 'Give Ada the bonus card, bring Ben along, and keep the Prestige yourself.'
		},
		completeWhen: ({ ply }) => ply >= 35
	},
	{
		id: 't4-agree',
		kind: 'observe',
		title: 'They think it over',
		target: 'contract-now',
		body: 'Everyone named has to agree.',
		completeWhen: ({ ply }) => ply >= 37
	},
	{
		id: 't4-launch',
		kind: 'action',
		title: 'Launch',
		target: 'btn-launch',
		body: 'Both agreed. You play first.',
		guard: {
			allowAction: (a) => a.type === 'launch' && a.order[0] === 0 && a.order[1] === 1,
			nudge: 'Press Launch on your terms.'
		},
		completeWhen: ({ ply }) => ply >= 38
	},
	{
		id: 't4-shield',
		kind: 'action',
		title: 'A free Shield',
		target: card(2),
		body: 'Echo Plate makes the first one cost no Action.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 2,
			nudge: 'Play a Shield.'
		},
		completeWhen: ({ ply }) => ply >= 39
	},
	{
		id: 't4-hob',
		kind: 'action',
		title: 'Play Hob Darrow',
		target: ({ draft }) =>
			draft?.hasDraft ? 'confirm' : draft?.chooserOpen ? 'choice-play-alt' : 'card-104',
		body: 'Hob lowers the Shields needed by 1. Take the Action with it.',
		guard: {
			allowAction: (a) => a.type === 'play' && a.card.face === 104,
			nudge: 'Tap Hob Darrow, then choose +1 Action.'
		},
		completeWhen: ({ ply }) => ply >= 40
	},
	{
		id: 't4-pass',
		kind: 'action',
		title: 'Leave the rest to them',
		target: 'btn-done',
		body: 'Ada and Ben each have a Damage card.',
		guard: {
			allowAction: (a) => a.type === 'pass',
			nudge: 'Press Done.'
		},
		completeWhen: ({ ply }) => ply >= 41
	},
	{
		id: 't4-allies',
		kind: 'observe',
		title: 'Your allies finish it',
		target: 'contract-now',
		body: 'Two Damage, and everyone is paid.',
		completeWhen: ({ ply }) => ply >= 47
	},
	{
		id: 't4-buy-done',
		kind: 'action',
		title: 'Skip the Armory',
		target: 'btn-done',
		body: 'You have what you need.',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Press Done.'
		},
		completeWhen: ({ ply }) => ply >= 48
	},
	{
		id: 't4-claim',
		kind: 'action',
		title: 'Claim Grand Fleet',
		badge: '5 of 5',
		target: ({ draft }) => (draft?.hasDraft ? 'confirm' : 'choice-claim'),
		body: 'A contract with every other captain along. That is your fifth Prestige.',
		guard: {
			allowAction: (a) => a.type === 'claim' && a.cards.length === 1,
			nudge: 'Claim Grand Fleet.'
		},
		completeWhen: ({ ply }) => ply >= 49
	},
	{
		id: 't4-finish',
		kind: 'observe',
		title: 'Last claims',
		body: 'Ada and Ben met none.',
		completeWhen: ({ pub }) => pub.phase === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'You win, 5 to 0',
		target: 'my-mat',
		body: 'One contract alone, two shared, a ship part, a crew member and two objectives. In a full game you race to 10.',
		nextLabel: 'Finish'
	}
];

export const driftwakeTutorial: TutorialDef<PublicView, PrivateView, Action, DriftwakeDraft> = {
	id: 'driftwake-basics',
	game: 'driftwake',
	title: 'Learn Driftwake',
	summary:
		'Fly a contract alone and two with rivals, fit out your ship, and claim both objectives to win.',
	duration: '6 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Ben'],
	config: { noBigContracts: false, winPrestige: 5 },
	script: { shuffles: SHUFFLES, randoms: RANDOMS },
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: GOALS,
	learned: [
		'A card costs 1 Action. A Reactor gives 2.',
		'Shields count for the contract and block hazard, which costs 1 Prestige each.',
		'Ship parts work every contract; crew join your deck.',
		'Terms share out all the pay and all the dice, and everyone named must agree.',
		'Claim an objective the turn you meet it.'
	]
};
