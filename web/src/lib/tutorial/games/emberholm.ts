/**
 * Scripted, strictly guided Emberholm tutorial ("Learn Emberholm").
 *
 * A 3-player base Emberholm match (You vs. Ada & Ben) played on Seed 147 with 100% real rules
 * (first to 10 points on their own turn wins):
 * - HUD orientation (your panel, resource hand, rivals)
 * - Opening placements in snake order + starting resources from your 2nd settlement
 * - Rolling dice & producing on everyone's turns
 * - Player-to-player trade offer, building Roads & Settlements
 * - Rolling a 7 & moving the Robber to block a hex and steal a card
 * - Upgrading Settlements to Cities (2 VP + double production)
 * - Buying & playing Development Cards (Trailblazers -> 2 free roads -> Longest Road +2 VP)
 * - Settling a 2:1 Harbour, trading with the Bank, buying a hidden Relic, and claiming 10 VP!
 */
import type { Action, Dev, PrivateView, PublicView } from '#lib/engine/emberholm.js';
import type { Mode } from '#lib/games/emberholm/moves.svelte.js';
import type { BotMove, TutorialDef, TutorialGoal, TutorialStep } from '../types.js';

export interface EmberholmDraft {
	openingCorner: number | null;
	mode: Mode | null;
	pending: boolean;
	viewingDev: Dev | null;
	tradeOpen: boolean;
	bankGive: number | null;
	bankTake: number | null;
}

function seededRandoms(seed: number, count: number): number[] {
	let s = seed >>> 0;
	const out: number[] = [];
	for (let i = 0; i < count; i++) {
		s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
		out.push(s & 0x3fffffff);
	}
	return out;
}

function roll(d1: number, d2: number): [number, number] {
	return [d1 - 1, d2 - 1];
}

/** Seed 147: central desert (hex 9), seat 0 goes first, rich corners c=41 & c=12, 2:1 Lumber at c=3. */
const LAYOUT_RANDOMS = seededRandoms(147, 64);

/** Predetermined 2d6 rolls across 6 quick turns (each pair is `[d1-1, d2-1]`). */
const ROLL_RANDOMS: number[] = [
	...roll(3, 3), // T1 You: 6  -> Forest(6) +1L, Pasture(6) +1W
	...roll(2, 3), // T1 Ada: 5  -> Hills(5) +1B
	...roll(5, 5), // T1 Ben: 10 -> Mtn(10) +1O
	...roll(3, 4), // T2 You: 7  -> Robber! Move to hex 13 & steal from Ada
	...roll(4, 6), // T2 Ada: 10 -> Fields(10) +1G, Mtn(10) +1O
	...roll(5, 5), // T2 Ben: 10 -> Fields(10) +1G, Mtn(10) +1O
	...roll(2, 4), // T3 You: 6  -> Forest(6)x2 +2L, Pasture(6) +1W
	...roll(4, 6), // T3 Ada: 10 -> Fields(10) +1G, Mtn(10) City +2O
	...roll(2, 2), // T3 Ben: 4  -> Fields(4) City +2G
	...roll(5, 5), // T4 You: 10 -> Fields(10) +1G, Mtn(10) City +2O
	...roll(2, 3), // T4 Ada: 5  -> Hills(5) City +2B
	...roll(4, 6), // T4 Ben: 10 -> Fields(10) +1G, Mtn(10) City +2O
	...roll(3, 3), // T5 You: 6  -> Forest(6) City+Sett +3L, Pasture(6) City +2W
	...roll(3, 5), // T5 Ada: 8  -> Robber blocks Ada's Fields(8)!
	...roll(4, 6), // T5 Ben: 10 -> Fields(10) +1G, Mtn(10) City +2O
	...roll(3, 3) // T6 You: 6  -> Forest(6) City+Sett +3L, Pasture(6) City +2W
];

/**
 * Predetermined DevDeck order (CardIds: 6 = Trailblazers, 9 = Relic).
 * 1st dev card bought (Turn 4) = Trailblazers; 2nd dev card bought (Turn 6) = Relic (+1 VP).
 */
const DEV_SHUFFLE: number[] = [6, 9];

/**
 * Scripted opponent actions keyed by exact committed ply.
 * Ada (seat 1) and Ben (seat 2) make deterministic opening placements, rolls, and one trade offer.
 */
const BOT_MOVES: BotMove<Action>[] = [
	// Opening placements (snake order: You -> Ada -> Ben -> Ben -> Ada -> You)
	{ ply: 1, seat: 1, action: { type: 'settle', corner: 22, side: 24 } },
	{ ply: 2, seat: 2, action: { type: 'settle', corner: 31, side: 37 } },
	{ ply: 3, seat: 2, action: { type: 'settle', corner: 19, side: 21 } },
	{ ply: 4, seat: 1, action: { type: 'settle', corner: 40, side: 51 } },

	// Turn 1: after You roll 6 (ply 6), Ada offers 1 Grain (card 57) for 1 Wool
	{
		ply: 7,
		seat: 1,
		action: { type: 'offer', to: 0, give: [57], want: [0, 0, 1, 0, 0, 0, 0, 0] }
	},

	// Rivals Turn 1
	{ ply: 11, seat: 1, action: { type: 'roll' } },
	{ ply: 12, seat: 1, action: { type: 'end' } },
	{ ply: 13, seat: 2, action: { type: 'roll' } },
	{ ply: 14, seat: 2, action: { type: 'end' } },

	// Rivals Turn 2
	{ ply: 19, seat: 1, action: { type: 'roll' } },
	{ ply: 20, seat: 1, action: { type: 'end' } },
	{ ply: 21, seat: 2, action: { type: 'roll' } },
	{ ply: 22, seat: 2, action: { type: 'end' } },

	// Rivals Turn 3
	{ ply: 26, seat: 1, action: { type: 'roll' } },
	{ ply: 27, seat: 1, action: { type: 'end' } },
	{ ply: 28, seat: 2, action: { type: 'roll' } },
	{ ply: 29, seat: 2, action: { type: 'end' } },

	// Rivals Turn 4
	{ ply: 34, seat: 1, action: { type: 'roll' } },
	{ ply: 35, seat: 1, action: { type: 'end' } },
	{ ply: 36, seat: 2, action: { type: 'roll' } },
	{ ply: 37, seat: 2, action: { type: 'end' } },

	// Rivals Turn 5
	{ ply: 45, seat: 1, action: { type: 'roll' } },
	{ ply: 46, seat: 1, action: { type: 'end' } },
	{ ply: 47, seat: 2, action: { type: 'roll' } },
	{ ply: 48, seat: 2, action: { type: 'end' } }
];

const STEPS: TutorialStep<PublicView, PrivateView, Action, EmberholmDraft>[] = [
	// ---- INTRO & HUD ORIENTATION ----
	{
		id: 'intro',
		kind: 'explain',
		title: 'Welcome to Emberholm',
		body: 'Settle a volcanic island, gather resources when the dice roll, trade, and grow settlements into cities. The first player to reach 10 points on their own turn wins.',
		badge: 'First to 10 pts',
		nextLabel: "Let's play"
	},
	{
		id: 'hud-you',
		kind: 'explain',
		title: 'Your status & resources',
		body: 'Here on the left is your seat: your points toward 10, your settlements, cities, and road length. Below it are your resource cards and build buttons.',
		target: 'seat:0',
		nextLabel: 'Next'
	},
	{
		id: 'hud-rivals',
		kind: 'explain',
		title: 'Your rivals',
		body: 'On the right are Ada and Ben. You can always see their points, how many cards they hold, and any trade offers they send you.',
		target: 'seat:1',
		nextLabel: 'Next'
	},

	// ---- OPENING PLACEMENTS ----
	{
		id: 'open-1-corner',
		kind: 'action',
		title: 'Place your 1st settlement',
		body: 'Everyone starts by placing 2 free settlements and 2 roads. Tap the highlighted intersection where Mountain (10), Pasture (6), and Fields (4) meet — 6 and 8 are the hottest numbers!',
		badge: 'Settlement = 1 pt',
		target: 'corner:41',
		guard: {
			ui: { corner: 41 },
			allowAction: (a) => a.type === 'settle' && a.corner === 41 && a.side === 60,
			nudge: 'Tap the highlighted corner between Mountain 10, Pasture 6, and Fields 4.'
		},
		completeWhen: (c) => c.draft?.openingCorner === 41 || c.ply >= 1
	},
	{
		id: 'open-1-road',
		kind: 'action',
		title: 'Place a connecting road',
		body: 'Each opening settlement gets a free road touching it. Tap the highlighted edge, then confirm "Settle here".',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:60'),
		guard: {
			ui: { side: 60 },
			allowAction: (a) => a.type === 'settle' && a.corner === 41 && a.side === 60,
			nudge: 'Tap the highlighted road edge and confirm your settlement.'
		},
		completeWhen: (c) => c.ply >= 1
	},
	{
		id: 'open-bots',
		kind: 'observe',
		title: 'Ada and Ben settle',
		body: 'Opening order snakes around the table: Ada places, Ben places twice in a row, and Ada places her second settlement before it comes back to you.',
		completeWhen: (c) => c.ply >= 5
	},
	{
		id: 'open-2-corner',
		kind: 'action',
		title: 'Place your 2nd settlement',
		body: 'Your 2nd settlement immediately gives you 1 starting resource from each touching hex! Tap this intersection of Pasture (9), Hills (5), and Forest (6) to start with Lumber, Brick, and Wool.',
		badge: 'Starting resources',
		target: 'corner:12',
		guard: {
			ui: { corner: 12 },
			allowAction: (a) => a.type === 'settle' && a.corner === 12 && a.side === 12,
			nudge: 'Tap the highlighted corner between Pasture 9, Hills 5, and Forest 6.'
		},
		completeWhen: (c) => c.draft?.openingCorner === 12 || c.ply >= 6
	},
	{
		id: 'open-2-road',
		kind: 'action',
		title: 'Point your road toward expansion',
		body: 'Place your second road heading toward the next open intersection (settlements must always stay at least 2 edges apart — the distance rule).',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:12'),
		guard: {
			ui: { side: 12 },
			allowAction: (a) => a.type === 'settle' && a.corner === 12 && a.side === 12,
			nudge: 'Tap the highlighted road edge and confirm.'
		},
		completeWhen: (c) => c.ply >= 6
	},

	// ---- TURN 1: ROLL, TRADE OFFER, BUILD ROAD ----
	{
		id: 't1-roll',
		kind: 'action',
		title: 'Turn 1: Roll the dice',
		body: 'Every turn begins by rolling two dice. Any hex matching the total produces resources for every settlement (1) or city (2) on its corners. Click Roll!',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Click Roll to start your turn.'
		},
		completeWhen: (c) => c.ply >= 7
	},
	{
		id: 't1-ada-offer-wait',
		kind: 'observe',
		title: 'Rolled a 6 — Lumber & Wool!',
		body: 'Both of your 6 hexes paid out (+1 Lumber, +1 Wool). Watch the right rail — Ada is sending you a trade offer!',
		completeWhen: (c) => c.ply >= 8
	},
	{
		id: 't1-accept-trade',
		kind: 'action',
		title: 'Accept Ada’s trade offer',
		body: 'On your turn you can trade with any rival. Ada wants 1 Wool and offers 1 Grain — you have spare Wool and need Grain for a new settlement. Click Accept!',
		badge: 'Player trading',
		target: 'offer-accept',
		guard: {
			allowAction: (a) => a.type === 'accept',
			nudge: 'Click Accept on Ada’s trade offer on the right.'
		},
		completeWhen: (c) => c.ply >= 9
	},
	{
		id: 't1-road',
		kind: 'action',
		title: 'Build a Road',
		body: 'Roads cost 1 Lumber + 1 Brick and let you reach new building spots. Click Road, tap the highlighted edge, and confirm.',
		badge: 'Road: 1 Lumber, 1 Brick',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'road' ? 'side:13' : 'act:road',
		guard: {
			ui: { mode: 'road', side: 13 },
			allowAction: (a) => a.type === 'road' && a.side === 13,
			nudge: 'Click Road in the build bar, tap the highlighted edge, and confirm.'
		},
		completeWhen: (c) => c.ply >= 10
	},
	{
		id: 't1-end',
		kind: 'action',
		title: 'End your turn',
		body: 'You’ve reached a great intersection for your next settlement. Click End turn to pass the dice to Ada.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Click End turn to pass to Ada.'
		},
		completeWhen: (c) => c.ply >= 11
	},
	{
		id: 'rivals-t1',
		kind: 'observe',
		title: 'Everyone produces on rivals’ rolls',
		body: 'Watch your hand as Ada rolls a 5 (+1 Brick for you!) and Ben rolls a 10 (+1 Ore!). You gather resources even when it isn’t your turn.',
		completeWhen: (c) => c.ply >= 15
	},

	// ---- TURN 2: ROLL 7, ROBBER, BUILD SETTLEMENT ----
	{
		id: 't2-roll',
		kind: 'action',
		title: 'Turn 2: Roll the dice',
		body: 'You now have Lumber, Brick, Wool, and Grain — enough for a new settlement! Roll the dice first.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Click Roll to begin Turn 2.'
		},
		completeWhen: (c) => c.ply >= 16
	},
	{
		id: 't2-robber',
		kind: 'action',
		title: 'Rolled a 7 — Move the Robber!',
		body: 'On a 7 nobody produces (and anyone holding more than 7 cards must discard half). Move the Robber onto Ada’s hot Fields (8) hex to block it and steal a random card from her!',
		badge: 'Robber blocks hex',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'hex:13'),
		guard: {
			ui: { hex: 13 },
			allowAction: (a) => a.type === 'robber' && a.hex === 13,
			nudge: 'Tap Ada’s Fields (8) hex and confirm moving the Robber there.'
		},
		completeWhen: (c) => c.ply >= 17
	},
	{
		id: 't2-settlement',
		kind: 'action',
		title: 'Build your 3rd Settlement',
		body: 'You stole an Ore from Ada! Now click Settlement and build on the highlighted corner (Fields 10, Forest 6, Mountain 3) to reach 3 points.',
		badge: 'Settlement = +1 pt',
		target: (c) =>
			c.draft?.pending
				? 'prompt-confirm'
				: c.draft?.mode === 'settlement'
					? 'corner:13'
					: 'act:settlement',
		guard: {
			ui: { mode: 'settlement', corner: 13 },
			allowAction: (a) => a.type === 'settlement' && a.corner === 13,
			nudge: 'Click Settlement, tap the highlighted corner, and confirm.'
		},
		completeWhen: (c) => c.ply >= 18
	},
	{
		id: 't2-end',
		kind: 'action',
		title: 'End your turn',
		body: 'You’re up to 3 points and now produce on two 10s (Fields + Mountain). End your turn.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Click End turn.'
		},
		completeWhen: (c) => c.ply >= 19
	},
	{
		id: 'rivals-t2',
		kind: 'observe',
		title: 'Rivals roll double 10s!',
		body: 'Both Ada and Ben roll 10 — your new Fields (10) and Mountain (10) flood your hand with Grain and Ore!',
		completeWhen: (c) => c.ply >= 23
	},

	// ---- TURN 3: UPGRADE TO A CITY ----
	{
		id: 't3-roll',
		kind: 'action',
		title: 'Turn 3: Roll the dice',
		body: 'You have 4 Ore and 2 Grain — enough to upgrade a settlement into a City! Roll the dice.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Click Roll.'
		},
		completeWhen: (c) => c.ply >= 24
	},
	{
		id: 't3-city',
		kind: 'action',
		title: 'Upgrade to a City',
		body: 'A City costs 3 Ore + 2 Grain, replaces a settlement, is worth 2 points (so +1 pt), and yields DOUBLE resources on every roll! Upgrade your southern settlement on Mountain (10).',
		badge: 'City = 2 pts · 2× yield',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'city' ? 'corner:41' : 'act:city',
		guard: {
			ui: { mode: 'city', corner: 41 },
			allowAction: (a) => a.type === 'city' && a.corner === 41,
			nudge: 'Click City, tap your southern settlement on Mountain 10, and confirm.'
		},
		completeWhen: (c) => c.ply >= 25
	},
	{
		id: 't3-end',
		kind: 'action',
		title: 'End your turn',
		body: 'You’re at 4 points, and your new City will double every 10, 6, and 4 rolled. End your turn.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Click End turn.'
		},
		completeWhen: (c) => c.ply >= 26
	},
	{
		id: 'rivals-t3',
		kind: 'observe',
		title: 'City double-yield in action',
		body: 'Watch your City pay out +2 Ore on Ada’s 10 and +2 Grain on Ben’s 4!',
		completeWhen: (c) => c.ply >= 30
	},

	// ---- TURN 4: 2ND CITY + BUY DEVELOPMENT CARD ----
	{
		id: 't4-roll',
		kind: 'action',
		title: 'Turn 4: Roll the dice',
		body: 'Your economy is humming. Roll the dice to start Turn 4!',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Click Roll.'
		},
		completeWhen: (c) => c.ply >= 31
	},
	{
		id: 't4-city',
		kind: 'action',
		title: 'Build your 2nd City',
		body: 'Upgrade your settlement on Pasture (9), Hills (5), and Forest (6) into a 2nd City to reach 5 points.',
		badge: '5 points',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'city' ? 'corner:12' : 'act:city',
		guard: {
			ui: { mode: 'city', corner: 12 },
			allowAction: (a) => a.type === 'city' && a.corner === 12,
			nudge: 'Click City, tap your settlement on Forest 6 / Hills 5, and confirm.'
		},
		completeWhen: (c) => c.ply >= 32
	},
	{
		id: 't4-buy-dev',
		kind: 'action',
		title: 'Buy a Development Card',
		body: 'Development cards cost 1 Ore, 1 Wool, and 1 Grain. They grant Knights, progress powers, or hidden Relic points. Click Dev card to draw one!',
		badge: '1 Ore, 1 Wool, 1 Grain',
		target: 'act:card',
		guard: {
			ui: { buy: true },
			allowAction: (a) => a.type === 'buy',
			nudge: 'Click Dev card in the build bar.'
		},
		completeWhen: (c) => c.ply >= 33
	},
	{
		id: 't4-end',
		kind: 'action',
		title: 'Wait one turn to play it',
		body: 'You drew Trailblazers (place 2 free roads!). Development cards cannot be played on the turn you buy them, so click End turn — you’ll unleash it next turn!',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Click End turn.'
		},
		completeWhen: (c) => c.ply >= 34
	},
	{
		id: 'rivals-t4',
		kind: 'observe',
		title: 'Preparing the final push',
		body: 'Ada rolls a 5 (+2 Brick from your new City!) and Ben rolls a 10 (+1 Grain, +2 Ore).',
		completeWhen: (c) => c.ply >= 38
	},

	// ---- TURN 5: GOAL TRACKER FINALE PART 1 (LONGEST ROAD + 2:1 HARBOUR) ----
	{
		id: 't5-goals-intro',
		kind: 'explain',
		title: 'Final stretch: Race to 10 points!',
		body: 'You’re halfway to victory at 5 points. Watch the Goal Tracker on the right — complete all three goals over the next two turns to win the island!',
		showGoals: true,
		nextLabel: 'Let’s win'
	},
	{
		id: 't5-roll',
		kind: 'action',
		title: 'Turn 5: Roll the dice',
		body: 'Roll the dice to fuel your final expansion.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Click Roll.'
		},
		completeWhen: (c) => c.ply >= 39
	},
	{
		id: 't5-road',
		kind: 'action',
		title: 'Extend your road chain',
		body: 'The first player to connect 5 roads claims Longest Road (+2 points!). You have 2 connected roads now — build a 3rd road heading toward the coast.',
		badge: 'Longest Road = +2 pts',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'road' ? 'side:11' : 'act:road',
		guard: {
			ui: { mode: 'road', side: 11 },
			allowAction: (a) => a.type === 'road' && a.side === 11,
			nudge: 'Click Road, tap the highlighted edge heading northwest, and confirm.'
		},
		completeWhen: (c) => c.ply >= 40
	},
	{
		id: 't5-play-trail',
		kind: 'action',
		title: 'Play Trailblazers',
		body: 'Now play your Trailblazers card! Click Trailblazers in your hand on the left, then click Play Trailblazers.',
		badge: '2 free roads',
		target: (c) => (c.draft?.viewingDev === 'trailblazers' ? 'play-card' : 'dev:trailblazers'),
		guard: {
			ui: { dev: 'trailblazers' },
			allowAction: (a) => a.type === 'play' && a.dev === 'trailblazers',
			nudge: 'Click Trailblazers in your hand, then click Play Trailblazers.'
		},
		completeWhen: (c) => c.ply >= 41
	},
	{
		id: 't5-free-road-1',
		kind: 'action',
		title: 'Place free road 1 of 2',
		body: 'Tap the highlighted coastal edge to place your 4th connected road for free.',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:6'),
		guard: {
			ui: { side: 6 },
			allowAction: (a) => a.type === 'road' && a.side === 6,
			nudge: 'Tap the highlighted edge toward the coast and confirm.'
		},
		completeWhen: (c) => c.ply >= 42
	},
	{
		id: 't5-free-road-2',
		kind: 'action',
		title: 'Place free road 2 — Claim Longest Road!',
		body: 'Tap the 2:1 Lumber Harbour edge to complete a 5-road chain and claim the +2 point Longest Road bonus!',
		badge: '+2 pts!',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:0'),
		guard: {
			ui: { side: 0 },
			allowAction: (a) => a.type === 'road' && a.side === 0,
			nudge: 'Tap the highlighted harbour edge and confirm.'
		},
		completeWhen: (c) => c.ply >= 43
	},
	{
		id: 't5-settlement',
		kind: 'action',
		title: 'Settle the 2:1 Lumber Harbour',
		body: 'Longest Road jumped you to 7 points! Now build a Settlement on the 2:1 Lumber Harbour — that gives you 8 points AND lets you trade 2 Lumber for any resource from the bank.',
		badge: '8 pts · 2:1 Lumber',
		target: (c) =>
			c.draft?.pending
				? 'prompt-confirm'
				: c.draft?.mode === 'settlement'
					? 'corner:3'
					: 'act:settlement',
		guard: {
			ui: { mode: 'settlement', corner: 3 },
			allowAction: (a) => a.type === 'settlement' && a.corner === 3,
			nudge: 'Click Settlement, tap the highlighted 2:1 Lumber Harbour corner, and confirm.'
		},
		completeWhen: (c) => c.ply >= 44
	},
	{
		id: 't5-end',
		kind: 'action',
		title: 'End your turn',
		body: 'Just 2 points left to win! End your turn and get ready to close out the match.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Click End turn.'
		},
		completeWhen: (c) => c.ply >= 45
	},
	{
		id: 'rivals-t5',
		kind: 'observe',
		title: 'Your Robber blocks Ada!',
		body: 'Ada rolls an 8, but your Robber on her Fields (8) blocks her Grain! Then Ben rolls a 10 (+1 Grain, +2 Ore for you).',
		completeWhen: (c) => c.ply >= 49
	},

	// ---- TURN 6: GOAL TRACKER FINALE PART 2 (3RD CITY, 2:1 HARBOUR TRADE, RELIC, WIN!) ----
	{
		id: 't6-roll',
		kind: 'action',
		title: 'Turn 6: Final roll!',
		body: 'Roll the dice for your winning turn!',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Click Roll.'
		},
		completeWhen: (c) => c.ply >= 50
	},
	{
		id: 't6-city',
		kind: 'action',
		title: 'Build your 3rd City (9 points!)',
		body: 'Upgrade your settlement on Fields (10) & Forest (6) into a 3rd City to reach 9 points!',
		badge: '9 points',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'city' ? 'corner:13' : 'act:city',
		guard: {
			ui: { mode: 'city', corner: 13 },
			allowAction: (a) => a.type === 'city' && a.corner === 13,
			nudge: 'Click City, tap your settlement on Fields 10, and confirm.'
		},
		completeWhen: (c) => c.ply >= 51
	},
	{
		id: 't6-harbour-trade',
		kind: 'action',
		title: 'Trade at your 2:1 Lumber Harbour',
		body: 'You need 1 Grain to buy a Dev card, and you have 6 Lumber! Open Trade, scroll to "Trade with the bank", pick 2 Lumber (harbour) → 1 Grain, and confirm.',
		badge: '2:1 Harbour trade',
		target: (c) =>
			!c.draft?.tradeOpen
				? 'act:trade'
				: c.draft.bankGive !== 0
					? 'bank-give:0'
					: c.draft.bankTake !== 3
						? 'bank-take:3'
						: 'bank-confirm',
		guard: {
			ui: { trade: true },
			allowAction: (a) => a.type === 'bank' && a.good === 0 && a.take === 3,
			nudge:
				'Open Trade, pick 2 Lumber under "Trade with the bank", pick Grain to get, and confirm.'
		},
		completeWhen: (c) => c.ply >= 52
	},
	{
		id: 't6-buy-relic',
		kind: 'action',
		title: 'Buy a Development Card for point #10!',
		body: 'Now you have Ore, Wool, and Grain. Click Dev card to draw!',
		target: 'act:card',
		guard: {
			ui: { buy: true },
			allowAction: (a) => a.type === 'buy',
			nudge: 'Click Dev card in the build bar.'
		},
		completeWhen: (c) => c.ply >= 53
	},
	{
		id: 't6-claim-win',
		kind: 'action',
		title: 'Reveal your Relic & claim victory!',
		body: 'You drew a Relic (+1 hidden point)! Unlike other development cards, Relics can be revealed the same turn you buy them when they reach 10 points. Click Win!',
		badge: '10 points!',
		target: 'prompt-win',
		guard: {
			allowAction: (a) => a.type === 'claim',
			nudge: 'Click Win to reveal your Relic and win the game!'
		},
		completeWhen: (c) => c.pub.phase === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'Victory — 10 points!',
		body: 'You won 10–2–2! Three Cities (6 pts), a Harbour Settlement (1 pt), Longest Road (2 pts), and your revealed Relic (1 pt). Take a look at your island, then wrap up.',
		badge: 'Final: 10–2–2',
		nextLabel: 'Finish tutorial'
	}
];

const GOALS: TutorialGoal<PublicView>[] = [
	{
		id: 'longest-road',
		label: 'Claim Longest Road (+2 pts)',
		progress: (pub, me) => ({
			done: pub.longest === me,
			detail: `${pub.players[me]?.roadLen ?? 0}/5 roads`
		})
	},
	{
		id: 'harbour-and-cities',
		label: 'Settle the 2:1 Harbour & build 3 Cities',
		progress: (pub, me) => {
			const cities = pub.players[me]?.cities ?? 0;
			const hasHarbour = pub.buildings[3]?.owner === me;
			return {
				done: cities >= 3 && hasHarbour,
				detail: `${cities}/3 cities${hasHarbour ? ' · harbour ✓' : ''}`
			};
		}
	},
	{
		id: 'win-10',
		label: 'Reach 10 points & win',
		progress: (pub, me) => ({
			done: pub.phase === 'over' && pub.winner === me,
			detail: `${pub.players[me]?.points ?? 0}/10 pts`
		})
	}
];

export const emberholmTutorial: TutorialDef<PublicView, PrivateView, Action, EmberholmDraft> = {
	id: 'emberholm-basics',
	game: 'emberholm',
	title: 'Learn Emberholm',
	summary:
		'Settle the island, trade resources, move the robber, build cities, claim Longest Road, and reach 10 points.',
	duration: '7 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Ben'],
	dock: { coach: 'bottom-right', goals: 'mid-right' },
	config: { ashfleet: false, tidewild: null },
	script: {
		shuffles: [DEV_SHUFFLE],
		randoms: [...LAYOUT_RANDOMS, ...ROLL_RANDOMS]
	},
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: GOALS,
	learned: [
		'Placing opening settlements & roads in snake order for starting resources',
		'Rolling dice and gathering resources on every player’s turn',
		'Trading with rivals and at 2:1 coastal harbours',
		'Moving the Robber on a 7 to block a hex and steal a card',
		'Upgrading Settlements to Cities for 2 points and double production',
		'Playing Development Cards, claiming Longest Road (+2), and winning at 10 points'
	]
};
