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
	bank?: boolean;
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
		body: 'Settle the island, collect resources when the dice roll, and build. The first player to 10 points on their own turn wins.',
		nextLabel: "Let's play"
	},
	{
		id: 'hud-you',
		kind: 'explain',
		title: 'This is you',
		body: 'Your points, your longest road and your knights. Your hand and what you can build sit just below.',
		target: 'seat:0',
		nextLabel: 'Next'
	},
	{
		id: 'hud-rivals',
		kind: 'explain',
		title: 'Your rivals',
		body: 'Ada and Ben. Their card shows points and how many cards they hold, never which ones.',
		target: 'seat:1',
		nextLabel: 'Next'
	},

	// ---- OPENING PLACEMENTS ----
	{
		id: 'open-1-corner',
		kind: 'action',
		title: 'Place your first settlement',
		body: 'A settlement collects from the three hexes it touches. This corner touches a 6, one of the numbers rolled most often. Tap it.',
		target: 'corner:41',
		guard: {
			ui: { corner: 41 },
			allowAction: (a) => a.type === 'settle' && a.corner === 41 && a.side === 60,
			nudge: 'Tap the marked corner between the 10, the 6 and the 4.'
		},
		completeWhen: (c) => c.draft?.openingCorner === 41 || c.ply >= 1
	},
	{
		id: 'open-1-road',
		kind: 'action',
		title: 'Add its road',
		body: 'Each opening settlement comes with a free road. Tap the marked side, then Settle here.',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:60'),
		guard: {
			ui: { side: 60 },
			allowAction: (a) => a.type === 'settle' && a.corner === 41 && a.side === 60,
			nudge: 'Tap the marked side, then press Settle here.'
		},
		completeWhen: (c) => c.ply >= 1
	},
	{
		id: 'open-bots',
		kind: 'observe',
		title: 'Ada and Ben settle',
		body: 'The second round of placing runs in reverse, so the last player places twice in a row.',
		completeWhen: (c) => c.ply >= 5
	},
	{
		id: 'open-2-corner',
		kind: 'action',
		title: 'Place your second settlement',
		body: 'This one pays you a card from each hex it touches, right now. Tap the corner for lumber, brick and wool.',
		target: 'corner:12',
		guard: {
			ui: { corner: 12 },
			allowAction: (a) => a.type === 'settle' && a.corner === 12 && a.side === 12,
			nudge: 'Tap the marked corner between the 9, the 5 and the 6.'
		},
		completeWhen: (c) => c.draft?.openingCorner === 12 || c.ply >= 6
	},
	{
		id: 'open-2-road',
		kind: 'action',
		title: 'Point its road somewhere useful',
		body: 'Settlements need two sides between them, so aim at a corner you can build on later.',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:12'),
		guard: {
			ui: { side: 12 },
			allowAction: (a) => a.type === 'settle' && a.corner === 12 && a.side === 12,
			nudge: 'Tap the marked side, then press Settle here.'
		},
		completeWhen: (c) => c.ply >= 6
	},

	// ---- TURN 1: ROLL, TRADE OFFER, BUILD ROAD ----
	{
		id: 't1-roll',
		kind: 'action',
		title: 'Roll the dice',
		body: 'Every turn starts here. Each hex showing the number pays everyone beside it: 1 card for a settlement, 2 for a city.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Press Roll to start your turn.'
		},
		completeWhen: (c) => c.ply >= 7
	},
	{
		id: 't1-ada-offer-wait',
		kind: 'observe',
		title: 'A 6 pays you twice',
		body: 'You sit on both 6 hexes: 1 lumber and 1 wool.',
		completeWhen: (c) => c.ply >= 8
	},
	{
		id: 't1-accept-trade',
		kind: 'action',
		title: 'Ada offers you a trade',
		body: 'She wants your spare wool for a grain, and you need grain for a settlement. Accept it.',
		target: 'offer-accept',
		guard: {
			allowAction: (a) => a.type === 'accept',
			nudge: 'Press Accept on Ada’s offer.'
		},
		completeWhen: (c) => c.ply >= 9
	},
	{
		id: 't1-road',
		kind: 'action',
		title: 'Build a road',
		body: 'What you can afford lights up in Build. Press Road, tap the marked side, then confirm.',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'road' ? 'side:13' : 'act:road',
		guard: {
			ui: { mode: 'road', side: 13 },
			allowAction: (a) => a.type === 'road' && a.side === 13,
			nudge: 'Press Road in Build, tap the marked side, then confirm.'
		},
		completeWhen: (c) => c.ply >= 10
	},
	{
		id: 't1-end',
		kind: 'action',
		title: 'End your turn',
		body: 'Your road reaches a corner for the next settlement. Pass the dice to Ada.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Press End turn.'
		},
		completeWhen: (c) => c.ply >= 11
	},
	{
		id: 'rivals-t1',
		kind: 'observe',
		title: 'Their rolls pay you too',
		body: 'Every roll pays everyone beside the number, whoever rolled it.',
		completeWhen: (c) => c.ply >= 15
	},

	// ---- TURN 2: ROLL 7, ROBBER, BUILD SETTLEMENT ----
	{
		id: 't2-roll',
		kind: 'action',
		title: 'Roll again',
		body: 'You hold everything a settlement costs, but the dice come first.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Press Roll.'
		},
		completeWhen: (c) => c.ply >= 16
	},
	{
		id: 't2-robber',
		kind: 'action',
		title: 'A 7: move the robber',
		body: 'Nothing pays on a 7. Put the robber on Ada’s 8 to stop it paying, and take a card from her. Anyone over 7 cards also loses half.',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'hex:13'),
		guard: {
			ui: { hex: 13 },
			allowAction: (a) => a.type === 'robber' && a.hex === 13,
			nudge: 'Tap Ada’s 8 hex, then confirm.'
		},
		completeWhen: (c) => c.ply >= 17
	},
	{
		id: 't2-settlement',
		kind: 'action',
		title: 'Build a settlement',
		body: 'It’s lit in Build. Press Settlement, tap the marked corner, then confirm.',
		target: (c) =>
			c.draft?.pending
				? 'prompt-confirm'
				: c.draft?.mode === 'settlement'
					? 'corner:13'
					: 'act:settlement',
		guard: {
			ui: { mode: 'settlement', corner: 13 },
			allowAction: (a) => a.type === 'settlement' && a.corner === 13,
			nudge: 'Press Settlement in Build, tap the marked corner, then confirm.'
		},
		completeWhen: (c) => c.ply >= 18
	},
	{
		id: 't2-end',
		kind: 'action',
		title: 'End your turn',
		body: '3 points, and two of your hexes now pay on a 10.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Press End turn.'
		},
		completeWhen: (c) => c.ply >= 19
	},
	{
		id: 'rivals-t2',
		kind: 'observe',
		title: 'Two 10s in a row',
		body: 'Both your 10 hexes pay each time: grain and ore.',
		completeWhen: (c) => c.ply >= 23
	},

	// ---- TURN 3: UPGRADE TO A CITY ----
	{
		id: 't3-roll',
		kind: 'action',
		title: 'Roll',
		body: 'You have the ore and grain for a city.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Press Roll.'
		},
		completeWhen: (c) => c.ply >= 24
	},
	{
		id: 't3-city',
		kind: 'action',
		title: 'Upgrade to a city',
		body: 'A city replaces a settlement. It’s worth 2 points instead of 1, and every hex pays it double.',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'city' ? 'corner:41' : 'act:city',
		guard: {
			ui: { mode: 'city', corner: 41 },
			allowAction: (a) => a.type === 'city' && a.corner === 41,
			nudge: 'Press City in Build, tap the marked settlement, then confirm.'
		},
		completeWhen: (c) => c.ply >= 25
	},
	{
		id: 't3-end',
		kind: 'action',
		title: 'End your turn',
		body: '4 points. That city now doubles every 10, 6 and 4.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Press End turn.'
		},
		completeWhen: (c) => c.ply >= 26
	},
	{
		id: 'rivals-t3',
		kind: 'observe',
		title: 'Your city pays double',
		body: 'Two cards from each hex instead of one.',
		completeWhen: (c) => c.ply >= 30
	},

	// ---- TURN 4: 2ND CITY + BUY DEVELOPMENT CARD ----
	{
		id: 't4-roll',
		kind: 'action',
		title: 'Roll',
		body: 'Another city is close.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Press Roll.'
		},
		completeWhen: (c) => c.ply >= 31
	},
	{
		id: 't4-city',
		kind: 'action',
		title: 'Build your second city',
		body: 'Upgrade the marked settlement to reach 5 points.',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'city' ? 'corner:12' : 'act:city',
		guard: {
			ui: { mode: 'city', corner: 12 },
			allowAction: (a) => a.type === 'city' && a.corner === 12,
			nudge: 'Press City in Build, tap the marked settlement, then confirm.'
		},
		completeWhen: (c) => c.ply >= 32
	},
	{
		id: 't4-buy-dev',
		kind: 'action',
		title: 'Buy a development card',
		body: 'You draw one unseen: a knight, a one-off power, or a relic worth a hidden point.',
		target: 'act:card',
		guard: {
			ui: { buy: true },
			allowAction: (a) => a.type === 'buy',
			nudge: 'Press Dev card in Build.'
		},
		completeWhen: (c) => c.ply >= 33
	},
	{
		id: 't4-end',
		kind: 'action',
		title: 'Save it for next turn',
		body: 'You drew Trailblazers: two free roads. A card can’t be played on the turn you buy it.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Press End turn.'
		},
		completeWhen: (c) => c.ply >= 34
	},
	{
		id: 'rivals-t4',
		kind: 'observe',
		title: 'Stocking up',
		body: 'Their rolls fill your hand for the last push.',
		completeWhen: (c) => c.ply >= 38
	},

	// ---- TURN 5: GOAL TRACKER FINALE PART 1 (LONGEST ROAD + 2:1 HARBOUR) ----
	{
		id: 't5-goals-intro',
		kind: 'explain',
		title: 'Halfway: 5 of 10 points',
		body: 'These three goals get you the other five in two turns. The list ticks itself off as you go.',
		showGoals: true,
		nextLabel: 'Let’s win'
	},
	{
		id: 't5-roll',
		kind: 'action',
		title: 'Roll',
		body: 'Start the push.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Press Roll.'
		},
		completeWhen: (c) => c.ply >= 39
	},
	{
		id: 't5-road',
		kind: 'action',
		title: 'Go for the longest road',
		body: 'The first unbroken line of 5 roads is worth 2 points. Add your third.',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'road' ? 'side:11' : 'act:road',
		guard: {
			ui: { mode: 'road', side: 11 },
			allowAction: (a) => a.type === 'road' && a.side === 11,
			nudge: 'Press Road in Build, tap the marked side, then confirm.'
		},
		completeWhen: (c) => c.ply >= 40
	},
	{
		id: 't5-play-trail',
		kind: 'action',
		title: 'Play Trailblazers',
		body: 'Open the card in your hand, then press Play.',
		target: (c) => (c.draft?.viewingDev === 'trailblazers' ? 'play-card' : 'dev:trailblazers'),
		guard: {
			ui: { dev: 'trailblazers' },
			allowAction: (a) => a.type === 'play' && a.dev === 'trailblazers',
			nudge: 'Open Trailblazers in your hand, then press Play.'
		},
		completeWhen: (c) => c.ply >= 41
	},
	{
		id: 't5-free-road-1',
		kind: 'action',
		title: 'First free road',
		body: 'Keep the line going toward the coast.',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:6'),
		guard: {
			ui: { side: 6 },
			allowAction: (a) => a.type === 'road' && a.side === 6,
			nudge: 'Tap the marked side, then confirm.'
		},
		completeWhen: (c) => c.ply >= 42
	},
	{
		id: 't5-free-road-2',
		kind: 'action',
		title: 'Second free road',
		body: 'The fifth in a row takes Longest road.',
		target: (c) => (c.draft?.pending ? 'prompt-confirm' : 'side:0'),
		guard: {
			ui: { side: 0 },
			allowAction: (a) => a.type === 'road' && a.side === 0,
			nudge: 'Tap the marked side, then confirm.'
		},
		completeWhen: (c) => c.ply >= 43
	},
	{
		id: 't5-settlement',
		kind: 'action',
		title: 'Settle the harbour',
		body: '7 points. A settlement here adds one, and its harbour trades 2 lumber for any card.',
		target: (c) =>
			c.draft?.pending
				? 'prompt-confirm'
				: c.draft?.mode === 'settlement'
					? 'corner:3'
					: 'act:settlement',
		guard: {
			ui: { mode: 'settlement', corner: 3 },
			allowAction: (a) => a.type === 'settlement' && a.corner === 3,
			nudge: 'Press Settlement in Build, tap the marked corner, then confirm.'
		},
		completeWhen: (c) => c.ply >= 44
	},
	{
		id: 't5-end',
		kind: 'action',
		title: 'End your turn',
		body: '8 points, two to go.',
		target: 'prompt-end',
		guard: {
			allowAction: (a) => a.type === 'end',
			nudge: 'Press End turn.'
		},
		completeWhen: (c) => c.ply >= 45
	},
	{
		id: 'rivals-t5',
		kind: 'observe',
		title: 'Your robber at work',
		body: 'Ada’s 8 comes up, and the robber stops it paying her.',
		completeWhen: (c) => c.ply >= 49
	},

	// ---- TURN 6: GOAL TRACKER FINALE PART 2 (3RD CITY, 2:1 HARBOUR TRADE, RELIC, WIN!) ----
	{
		id: 't6-roll',
		kind: 'action',
		title: 'Roll for the win',
		body: 'Your last turn, if all goes well.',
		target: 'prompt-roll',
		guard: {
			allowAction: (a) => a.type === 'roll',
			nudge: 'Press Roll.'
		},
		completeWhen: (c) => c.ply >= 50
	},
	{
		id: 't6-city',
		kind: 'action',
		title: 'Build your third city',
		body: 'Upgrade the marked settlement for 9 points.',
		target: (c) =>
			c.draft?.pending ? 'prompt-confirm' : c.draft?.mode === 'city' ? 'corner:13' : 'act:city',
		guard: {
			ui: { mode: 'city', corner: 13 },
			allowAction: (a) => a.type === 'city' && a.corner === 13,
			nudge: 'Press City in Build, tap the marked settlement, then confirm.'
		},
		completeWhen: (c) => c.ply >= 51
	},
	{
		id: 't6-harbour-trade',
		kind: 'action',
		title: 'Trade with the bank',
		body: 'You’re one grain short of a development card. Your harbour gives 1 grain for 2 lumber.',
		target: (c) =>
			!c.draft?.tradeOpen
				? 'act:bank'
				: !c.draft.bank
					? 'trade-bank'
					: c.draft.bankGive !== 0
						? 'bank-give:0'
						: c.draft.bankTake !== 3
							? 'bank-take:3'
							: 'bank-confirm',
		guard: {
			ui: { trade: true },
			allowAction: (a) => a.type === 'bank' && a.good === 0 && a.take === 3,
			nudge: 'Press Bank, then Lumber to give, Grain to get, and confirm.'
		},
		completeWhen: (c) => c.ply >= 52
	},
	{
		id: 't6-buy-relic',
		kind: 'action',
		title: 'Buy one more card',
		body: 'A relic would be your tenth point.',
		target: 'act:card',
		guard: {
			ui: { buy: true },
			allowAction: (a) => a.type === 'buy',
			nudge: 'Press Dev card in Build.'
		},
		completeWhen: (c) => c.ply >= 53
	},
	{
		id: 't6-claim-win',
		kind: 'action',
		title: 'Show your relic and win',
		body: 'A relic counts the moment it takes you to 10, even on the turn you buy it.',
		target: 'prompt-win',
		guard: {
			allowAction: (a) => a.type === 'claim',
			nudge: 'Press Win.'
		},
		completeWhen: (c) => c.pub.phase === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'You win, 10 to 2 to 2',
		body: 'Three cities (6), a settlement (1), Longest road (2) and a relic (1). Look over your island, then finish.',
		nextLabel: 'Finish tutorial'
	}
];

const GOALS: TutorialGoal<PublicView>[] = [
	{
		id: 'longest-road',
		label: 'Take Longest road (+2)',
		progress: (pub, me) => ({
			done: pub.longest === me,
			detail: `${pub.players[me]?.roadLen ?? 0}/5 roads`
		})
	},
	{
		id: 'harbour-and-cities',
		label: '3 cities and a harbour',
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
		label: 'Reach 10 points',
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
	summary: 'Settle, trade, move the robber, build cities and race to 10 points.',
	duration: '7 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Ben'],
	goalsDock: 'mid-right',
	config: { ashfleet: false, tidewild: null },
	script: {
		shuffles: [DEV_SHUFFLE],
		randoms: [...LAYOUT_RANDOMS, ...ROLL_RANDOMS]
	},
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: GOALS,
	learned: [
		'Each roll pays everyone beside the number, whoever rolled it',
		'What you can afford lights up in Build; press it to see where it can go',
		'A 7 moves the robber, and costs anyone over 7 cards half their hand',
		'Cities are worth 2 points and pay double',
		'Harbours make bank trades cheaper',
		'Longest road is worth 2 points, and a relic can win on the turn you buy it'
	]
};
