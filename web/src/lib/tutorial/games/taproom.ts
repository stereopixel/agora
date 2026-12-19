/**
 * Taproom interactive tutorial — "Learn Taproom".
 *
 * A 3-evening, 2-player scripted match (You vs. Ada) covering every core rule:
 * - Evening 1: HUD orientation, drawing into tables, Counter Guest Keep/Redo,
 *   coaster dice drafting, placing dice on Tables / Brewer / Monk, collecting
 *   Thalers & Beer, buying a Tavern card (Dishwasher), recruiting a Guest
 *   (triggering Monastery space 2 for a free Barback), and Safe/Storage carryover.
 * - Evening 2: Turn Track Moon choice, seeing newly bought/recruited cards arrive
 *   from the top of your deck, Dishwasher +1 pip boost, and flipping a Tavern tile
 *   (Safe) for a permanent upgrade + 10 VP Noble.
 * - Evening 3 (Final Evening): Goal Tracker, extra coloured die Moon bonus,
 *   seating your 10 VP Noble, brewing 11 Beer to recruit a second 10 VP Noble,
 *   buying a Table for extra VP, and winning final scoring.
 */
import type { Action, PrivateView, PublicView, Space } from '#lib/engine/taproom.js';
import type { Draft, Mode } from '#lib/games/taproom/planner.svelte.js';
import type { BotMove, StepContext, TutorialDef, TutorialGoal, TutorialStep } from '../types.js';

export interface TaproomDraft {
	selected: number | null;
	pick: number | null;
	mode: Mode | null;
	draft: Draft | null;
	choices: Draft[] | null;
}

type Ctx = StepContext<PublicView, PrivateView, TaproomDraft>;

// ---- Deterministic shuffles (CardId face values; Taproom draws from the END of each zone) -----
// CardIds: Barback=0, Dishwasher=1, Server=2, Table=3, Brewer=4, Noble=5, Reg1=6, Reg2=7,
// Guests = 8 + GUESTS index (8 = 3-Beer Guest in Pile3; 9..28 = the 30 cards in GuestDraw).

const BARBACK = 0;
const DISHWASHER = 1;
const SERVER = 2;
const TABLE = 3;
const BREWER = 4;
const REG1 = 6;
const REG2 = 7;

// GuestDraw holds 30 cards (all GUESTS[1..=20] with their copy counts).
// We put the 4 opening Display faces at the END (dealt to CardRefs 117, 116, 115, 114):
// 9 (4 Beer, 3 VP, +1 Monk, die 3) -> CardRef 117
// 12 (5 Beer, 2 VP, +Dishwasher, die 3) -> CardRef 116
// 19 (6 Beer, 3 VP, +3 Thalers, die 4) -> CardRef 115
// 24 (7 Beer, 4 VP, +2 Monk, die 6) -> CardRef 114
const GUEST_DRAW_ALL: number[] = [
	9, 9, 10, 10, 11, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 19, 20, 21, 22, 23,
	24, 25, 26, 27, 28
];
const DISPLAY_END = [14, 16, 24, 19, 12, 9];
const GUEST_DRAW_SHUFFLE: number[] = (() => {
	const rest = [...GUEST_DRAW_ALL];
	for (const f of DISPLAY_END) {
		const idx = rest.indexOf(f);
		if (idx >= 0) rest.splice(idx, 1);
	}
	return [...rest, ...DISPLAY_END];
})();

// Seat 0 starting deck (10 cards: four Reg2, three Reg1, Server, Table, Brewer).
// Evening 1 draws from END: Server, Brewer, Reg2, Reg2, Reg1 (3 tables full).
// Remaining for Evening 2 (bottom to top): Reg1, Reg1, Reg2, Reg2, Table.
const SEAT0_START_SHUFFLE = [REG1, REG1, REG2, REG2, TABLE, REG1, REG2, REG2, BREWER, SERVER];

// Seat 1 (Ada) starting deck (10 cards): Evening 1 draws from END: Reg2, Reg2, Reg1 (0 Servers).
const SEAT1_START_SHUFFLE = [BREWER, TABLE, SERVER, REG1, REG1, REG2, REG2, REG1, REG2, REG2];

// Seat 0 Evening 3 reshuffle (13 cards in discard after Evenings 1 & 2):
// E1 play: Server, Brewer, Reg2, Reg2, Reg1
// E2 play: Barback(bonus), Barback(monastery), Guest 9, Dishwasher, Table, Reg2, Reg2, Reg1
// Drawn from END: Brewer, Server, Barback, Barback, Reg2 -> 3rd table filled!
const SEAT0_E3_SHUFFLE = [
	REG1,
	REG2,
	REG2,
	TABLE,
	DISHWASHER,
	9,
	REG1,
	REG2,
	REG2,
	BARBACK,
	BARBACK,
	SERVER,
	BREWER
];

// Seat 1 (Ada) Evening 3 reshuffle (7 cards in discard after Evenings 1 & 2):
// E1 play: Reg2, Reg2, Reg1; E2 play: Guest 8 (3-Beer), Barback, Reg2, Reg2.
// Drawn from END: Reg2, Reg2.
const SEAT1_E3_SHUFFLE = [REG1, REG2, REG2, BARBACK, 8, REG2, REG2];

// ---- Helpers ----------------------------------------------------------------------------------

function spaceTarget(space: Space): string {
	return space.type === 'table' ? `table:${space.index}` : `tile:${space.type}`;
}

/** Spotlight the next loose die matching `value` (or the target space once selected). */
function placeStepTarget(ctx: Ctx, wantedValue: number, space: Space): string | null {
	const p = ctx.pub.players[ctx.me];
	if (!p) return null;
	const sel = ctx.draft?.selected;
	if (sel !== null && sel !== undefined) {
		const d = p.dice.find((x) => x.id === sel);
		if (d && d.value === wantedValue && d.at === null) return spaceTarget(space);
	}
	const die = p.dice.find((d) => d.at === null && d.value === wantedValue);
	return die ? `die:${die.id}` : spaceTarget(space);
}

/** Spotlight the next die still sitting on the board during Serve. */
function nextPlacedTarget(ctx: Ctx): string | null {
	const p = ctx.pub.players[ctx.me];
	const placed = p?.dice.find((d) => d.at !== null);
	return placed?.at ? spaceTarget(placed.at) : null;
}

/** Spotlight coaster die `index` until selected, then `prompt-confirm`. */
function draftTarget(ctx: Ctx, index: number): string {
	return ctx.draft?.pick === index ? 'prompt-confirm' : `coaster:${index}`;
}

function hasDieAt(pub: PublicView, me: number, space: Space): boolean {
	return pub.players[me].dice.some(
		(d) =>
			d.at !== null &&
			d.at.type === space.type &&
			(space.type !== 'table' || (d.at.type === 'table' && d.at.index === space.index))
	);
}

function diceCountAt(pub: PublicView, me: number, spaceType: Space['type']): number {
	return pub.players[me].dice.filter((d) => d.at?.type === spaceType).length;
}

// ---- Bot moves (seat 1 = Ada), keyed by 0-based committed ply ---------------------------------

const BOT_MOVES: BotMove<Action>[] = [
	// === EVENING 1 ===
	// Ply 0: You Keep -> Ply 1: Ada Keeps -> Roll -> Draft
	{ ply: 1, seat: 1, action: { type: 'keep' } },
	// Draft (4 rounds): You pick at 2, 4, 6, 8; Ada picks at 3, 5, 7, 9
	{ ply: 3, seat: 1, action: { type: 'pick', index: 1 } }, // Ada takes 2
	{ ply: 5, seat: 1, action: { type: 'pick', index: 2 } }, // Ada takes 3
	{ ply: 7, seat: 1, action: { type: 'pick', index: 1 } }, // Ada takes 3
	{ ply: 9, seat: 1, action: { type: 'pick', index: 0 } }, // Ada takes 4
	// Plan: You place 5 dice (plies 10..14) + Ready (ply 15) -> Ada places & Readies (plies 16..20)
	{ ply: 16, seat: 1, action: { type: 'place', die: 0, space: { type: 'table', index: 0 } } },
	{ ply: 17, seat: 1, action: { type: 'place', die: 1, space: { type: 'cashbox' } } },
	{ ply: 18, seat: 1, action: { type: 'place', die: 2, space: { type: 'barrel' } } },
	{ ply: 19, seat: 1, action: { type: 'ready' } },
	// Serve (You are start player):
	// You remove 5 dice (plies 20..24), Buy Dishwasher (25), Recruit Guest 88 (26), Done (27)
	// Ada serves (plies 28..32): removes 3 dice, buys Barback (2 Thalers), Done -> Evening 2
	{ ply: 28, seat: 1, action: { type: 'remove', die: 0 } },
	{ ply: 29, seat: 1, action: { type: 'remove', die: 1 } },
	{ ply: 30, seat: 1, action: { type: 'remove', die: 2 } },
	{ ply: 31, seat: 1, action: { type: 'buy', kind: 'barback' } },
	{ ply: 32, seat: 1, action: { type: 'done' } },

	// === EVENING 2 ===
	// Bonus: You Choose Barback (ply 33) -> Ada Chooses 3-Beer Guest (ply 34)
	{ ply: 34, seat: 1, action: { type: 'choose', option: 0 } },
	// Draw: You Keep (ply 35) -> Ada Keeps (ply 36) -> Roll -> Draft
	{ ply: 36, seat: 1, action: { type: 'keep' } },
	// Draft (4 rounds): You pick at 37, 39, 41, 43; Ada picks at 38, 40, 42, 44
	{ ply: 38, seat: 1, action: { type: 'pick', index: 2 } }, // Ada takes 3
	{ ply: 40, seat: 1, action: { type: 'pick', index: 1 } }, // Ada takes 4
	{ ply: 42, seat: 1, action: { type: 'pick', index: 1 } }, // Ada takes 4
	{ ply: 44, seat: 1, action: { type: 'pick', index: 0 } }, // Ada takes 5
	// Plan: You place 4 dice (plies 45..48) + Ready (ply 49) -> Ada places & Readies (plies 50..54)
	{ ply: 50, seat: 1, action: { type: 'place', die: 0, space: { type: 'table', index: 0 } } },
	{ ply: 51, seat: 1, action: { type: 'place', die: 1, space: { type: 'cashbox' } } },
	{ ply: 52, seat: 1, action: { type: 'place', die: 2, space: { type: 'barrel' } } },
	{ ply: 53, seat: 1, action: { type: 'place', die: 3, space: { type: 'monk' } } },
	{ ply: 54, seat: 1, action: { type: 'ready' } },
	// Serve (Ada is start player in Evening 2!):
	// Ada removes 4 dice (55..58), buys Dishwasher (59), Done (60)
	{ ply: 55, seat: 1, action: { type: 'remove', die: 0 } },
	{ ply: 56, seat: 1, action: { type: 'remove', die: 1 } },
	{ ply: 57, seat: 1, action: { type: 'remove', die: 2 } },
	{ ply: 58, seat: 1, action: { type: 'remove', die: 3 } },
	{ ply: 59, seat: 1, action: { type: 'buy', kind: 'dishwasher' } },
	{ ply: 60, seat: 1, action: { type: 'done' } },
	// You serve: remove 4 dice (61..64), Upgrade Safe (65), Done (66) -> Evening 3

	// === EVENING 3 (Final Evening) ===
	// Bonus: You Choose +1 extra die (ply 67) -> Ada Chooses Dishwasher (ply 68)
	{ ply: 68, seat: 1, action: { type: 'choose', option: 1 } },
	// Draw (both decks reshuffle mid-draw!): You Keep (ply 69) -> Ada Keeps (ply 70) -> Roll -> Draft
	{ ply: 70, seat: 1, action: { type: 'keep' } },
	// Draft (4 rounds): You pick at 71, 73, 75, 77; Ada picks at 72, 74, 76, 78
	{ ply: 72, seat: 1, action: { type: 'pick', index: 0 } }, // Ada takes 2
	{ ply: 74, seat: 1, action: { type: 'pick', index: 2 } }, // Ada takes 4
	{ ply: 76, seat: 1, action: { type: 'pick', index: 0 } }, // Ada takes 5
	{ ply: 78, seat: 1, action: { type: 'pick', index: 0 } }, // Ada takes 3
	// Plan: You place 6 dice (plies 79..84) + Ready (ply 85) -> Ada places & Readies (plies 86..90)
	{ ply: 86, seat: 1, action: { type: 'place', die: 1, space: { type: 'table', index: 2 } } },
	{ ply: 87, seat: 1, action: { type: 'place', die: 0, space: { type: 'cashbox' } } },
	{ ply: 88, seat: 1, action: { type: 'place', die: 2, space: { type: 'barrel' } } },
	{ ply: 89, seat: 1, action: { type: 'place', die: 3, space: { type: 'monk' } } },
	{ ply: 90, seat: 1, action: { type: 'ready' } },
	// Serve (You are start player in Evening 3):
	// You remove 6 dice (91..96), Recruit 1 Noble (97), Buy Table (98), Done (99)
	// Ada serves (100..105): removes 4 dice, buys Server (4 Thalers), Done -> Scoring -> Over!
	{ ply: 100, seat: 1, action: { type: 'remove', die: 1 } },
	{ ply: 101, seat: 1, action: { type: 'remove', die: 0 } },
	{ ply: 102, seat: 1, action: { type: 'remove', die: 2 } },
	{ ply: 103, seat: 1, action: { type: 'remove', die: 3 } },
	{ ply: 104, seat: 1, action: { type: 'buy', kind: 'server' } },
	{ ply: 105, seat: 1, action: { type: 'done' } }
];

// ---- Steps ------------------------------------------------------------------------------------

const STEPS: TutorialStep<PublicView, PrivateView, Action, TaproomDraft>[] = [
	// === INTRO & HUD ORIENTATION ===
	{
		id: 'welcome',
		kind: 'explain',
		title: 'Welcome to Taproom',
		body: 'Run the busiest tavern in town over 3 evenings (a full match is 8). Draft dice, serve guests for Thalers and Beer, upgrade your tavern, and recruit 10-point Nobles. Most victory points in your deck at the end wins!',
		badge: '3-Evening Guided Match',
		nextLabel: 'Show me around'
	},
	{
		id: 'hud-market',
		kind: 'explain',
		title: 'The Market',
		body: 'Up top are the cards you can add to your deck: Guests (bought with Beer), 10-point Nobles (bought with Beer or earned by flipping tiles), and Tavern cards (bought with Thalers). Every card you gain goes straight onto the top of your deck!',
		target: 'market',
		nextLabel: 'Next'
	},
	{
		id: 'hud-board',
		kind: 'explain',
		title: 'Your Tavern Board',
		body: 'Each evening you draw from your deck until all your tables are full. Regulars and Guests sit at tables; Tavern cards activate powers on your board (like extra dice from Servers or stronger Beer from Brewers).',
		target: 'tavern-board',
		nextLabel: 'Next'
	},
	{
		id: 'hud-mat',
		kind: 'explain',
		title: 'Your Mat, Track & Rival',
		body: 'On the left is your mat (Thalers, Beer, dice tray, and Serve actions) plus the Evening & Monastery card below it. Your rival Ada sits on the right. Let’s start Evening 1!',
		target: 'my-mat',
		nextLabel: 'Start Evening 1'
	},

	// === EVENING 1: DRAW ===
	{
		id: 'e1-keep',
		kind: 'action',
		title: 'Keep your opening draw',
		body: 'Your 3 tables filled with Regulars (2, 2, 1), and you drew both a Server (+1 coloured die) and a Brewer (+1 Beer per Brewer die). You have 1 Counter Guest so you could Redo the draw—this hand is great, so tap Keep.',
		badge: 'Draw Phase',
		target: 'keep',
		guard: {
			allowAction: (a) => a.type === 'keep',
			nudge: 'Tap Keep in the top bar to lock in this draw.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draft'
	},

	// === EVENING 1: DRAFT ===
	{
		id: 'e1-draft-0',
		kind: 'action',
		title: 'Draft a 1 for your Brewer',
		body: 'Your Server rolled a coloured 2 for you. Now you and Ada draft 4 white dice from coasters that pass between you. The Brewer accepts 1s or 6s—tap the 1 on your coaster, then confirm.',
		badge: 'Coaster Draft 1/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 1 on your coaster (first die), then click Take the 1.'
		},
		completeWhen: ({ pub }) => pub.round >= 1
	},
	{
		id: 'e1-draft-1',
		kind: 'action',
		title: 'Draft a 6 for your Brewer',
		body: 'Coasters swapped! Take the 6—because you drew a Brewer card, each 1 or 6 on your Brewer pays 2 Beer instead of 1. Two dice there will give you 4 Beer!',
		badge: 'Coaster Draft 2/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 6 on your coaster, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 2
	},
	{
		id: 'e1-draft-2',
		kind: 'action',
		title: 'Draft a 5 for the Monk',
		body: 'A 5 fits on your Monk space to advance on the Monastery Track and earn free bonuses. Take the 5!',
		badge: 'Coaster Draft 3/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 5 on your coaster, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 3
	},
	{
		id: 'e1-draft-3',
		kind: 'action',
		title: 'Take the last die (a 2)',
		body: 'Take the remaining 2—now you have two 2s to serve both of your 2-Thaler Regulars!',
		badge: 'Coaster Draft 4/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the remaining 2, then confirm.'
		},
		completeWhen: ({ pub }) => pub.phase === 'plan'
	},

	// === EVENING 1: PLAN ===
	{
		id: 'e1-plan-tables',
		kind: 'action',
		title: 'Serve your two 2-Thaler Regulars',
		body: 'Tap a 2 in your dice tray, then tap a matching Regular table. Place both of your 2s on the two Regular-2 tables to earn 4 Thalers.',
		badge: 'Plan Phase',
		target: (ctx) => {
			if (!hasDieAt(ctx.pub, ctx.me, { type: 'table', index: 0 })) {
				return placeStepTarget(ctx, 2, { type: 'table', index: 0 });
			}
			return placeStepTarget(ctx, 2, { type: 'table', index: 1 });
		},
		guard: {
			allowAction: (a) =>
				a.type === 'place' &&
				a.space.type === 'table' &&
				(a.space.index === 0 || a.space.index === 1),
			nudge: 'Place your two 2s on the first two tables (each needs a 2).'
		},
		completeWhen: ({ pub, me }) =>
			hasDieAt(pub, me, { type: 'table', index: 0 }) &&
			hasDieAt(pub, me, { type: 'table', index: 1 })
	},
	{
		id: 'e1-plan-brewer',
		kind: 'action',
		title: 'Load the Brewer with 1 and 6',
		body: 'Unlike tables (1 die max), the Brewer takes any number of 1s and 6s. Place both your 1 and your 6 on the Brewer for 4 Beer total.',
		target: (ctx) => {
			const has1 = ctx.pub.players[ctx.me].dice.some(
				(d) => d.value === 1 && d.at?.type === 'brewer'
			);
			return placeStepTarget(ctx, has1 ? 6 : 1, { type: 'brewer' });
		},
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'brewer',
			nudge: 'Place your 1 and your 6 on the Brewer tile (bottom right).'
		},
		completeWhen: ({ pub, me }) => diceCountAt(pub, me, 'brewer') === 2
	},
	{
		id: 'e1-plan-monk',
		kind: 'action',
		title: 'Place your 5 on the Monk',
		body: 'Place your 5 on the Monk space to take 1 step on the Monastery Track. Each even space on that track grants a free reward!',
		target: (ctx) => placeStepTarget(ctx, 5, { type: 'monk' }),
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'monk',
			nudge: 'Tap your 5, then tap the Monk tile along the bar.'
		},
		completeWhen: ({ pub, me }) => diceCountAt(pub, me, 'monk') === 1
	},
	{
		id: 'e1-ready',
		kind: 'action',
		title: 'Lock in your plan',
		body: 'All 5 dice are placed! Tap Ready in the top bar to start the Serve phase.',
		target: 'ready',
		guard: {
			allowAction: (a) => a.type === 'ready',
			nudge: 'Tap Ready in the top bar.'
		},
		completeWhen: ({ pub }) => pub.phase === 'serve'
	},

	// === EVENING 1: SERVE ===
	{
		id: 'e1-collect',
		kind: 'action',
		title: 'Collect all 5 dice',
		body: 'Click each die on your board to collect its payout: 4 Thalers from tables, 4 Beer from the Brewer, and 1 Monastery step from the Monk.',
		badge: 'Serve Phase',
		target: (ctx) => nextPlacedTarget(ctx),
		guard: {
			allowAction: (a) => a.type === 'remove',
			nudge: 'Click a placed die on your board to collect its reward.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].dice.every((d) => d.at === null)
	},
	{
		id: 'e1-buy-dishwasher',
		kind: 'action',
		title: 'Buy a Dishwasher (3 Thalers)',
		body: 'Spend 3 of your 4 Thalers to buy a Dishwasher from the Market (top right) and confirm. Dishwashers let you lift a die by +1 pip next evening, and every card you buy goes on top of your deck!',
		target: (ctx) => (ctx.draft?.draft ? 'prompt-confirm' : 'tavern:dishwasher'),
		guard: {
			allowAction: (a) => a.type === 'buy' && a.kind === 'dishwasher',
			nudge: 'Tap Dishwasher in the Market, then tap Confirm.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].bought[1]
	},
	{
		id: 'e1-recruit-guest',
		kind: 'action',
		title: 'Recruit a Guest for 4 Beer',
		body: 'Spend your 4 Beer to recruit the highlighted 3-VP Guest (gives +1 Monk step immediately). That second Monastery step hits space 2 and awards a free Barback onto your deck!',
		badge: '3 VP + Monastery Bonus',
		target: (ctx) => (ctx.draft?.draft ? 'prompt-confirm' : 'guest:117'),
		guard: {
			allowAction: (a) => a.type === 'recruit' && a.card === 117,
			nudge: 'Tap the 4-Beer Guest (3 VP, +1 Monk) in the Market, then Confirm.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].recruited
	},
	{
		id: 'e1-done',
		kind: 'action',
		title: 'End Evening 1',
		body: 'Tap End turn. Your Safe automatically saves up to 2 leftover Thalers (you keep 1 Thaler for Evening 2), and Beer Storage saves up to 2 Beer.',
		target: 'done',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Tap End turn in the top bar.'
		},
		completeWhen: ({ pub }) => pub.turn >= 2
	},

	// === EVENING 2: BONUS & DRAW ===
	{
		id: 'e2-bonus',
		kind: 'action',
		title: 'Evening 2 Moon Bonus',
		body: 'The Moon advances each evening with a bonus! Choose a Barback—every Barback you draw gives +1 free Beer during Serve.',
		badge: 'Evening 2 of 3',
		target: 'bonus:1',
		guard: {
			allowAction: (a) => a.type === 'choose' && a.option === 1,
			nudge: 'Tap Barback in the top bar.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draw'
	},
	{
		id: 'e2-keep',
		kind: 'action',
		title: 'See your new cards arrive!',
		body: 'Everything you gained last evening came right off the top of your deck: 2 Barbacks (+2 Beer), your 3-VP Guest (needs a 3), your Dishwasher (+1 pip), plus a Table card opening a 4th table! Tap Keep.',
		target: 'keep',
		guard: {
			allowAction: (a) => a.type === 'keep',
			nudge: 'Tap Keep to lock in this draw.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draft'
	},

	// === EVENING 2: DRAFT ===
	{
		id: 'e2-draft-0',
		kind: 'action',
		title: 'Draft a 2',
		body: 'Take the 2—with your Dishwasher, even a 2 can serve your 3-pip Guest!',
		badge: 'Coaster Draft 1/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 2 (first die), then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 1
	},
	{
		id: 'e2-draft-1',
		kind: 'action',
		title: 'Draft another 2',
		body: 'Take the first 2 on this coaster for one of your Regular-2 tables.',
		badge: 'Coaster Draft 2/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the first 2, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 2
	},
	{
		id: 'e2-draft-2',
		kind: 'action',
		title: 'Draft a 1 for the Brewer',
		body: 'Take the 1 so your Brewer adds another Beer on top of your two Barbacks.',
		badge: 'Coaster Draft 3/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 1, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 3
	},
	{
		id: 'e2-draft-3',
		kind: 'action',
		title: 'Take the last 2',
		body: 'Take the remaining 2 to finish drafting.',
		badge: 'Coaster Draft 4/4',
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the remaining 2, then confirm.'
		},
		completeWhen: ({ pub }) => pub.phase === 'plan'
	},

	// === EVENING 2: PLAN ===
	{
		id: 'e2-plan-boost',
		kind: 'action',
		title: 'Boost a 2 with your Dishwasher',
		body: 'Your new Guest at Table 1 needs a 3, but you only have 2s. Because you drew a Dishwasher, tap any 2 and place it on Table 1—it automatically boosts +1 to 3!',
		badge: 'Dishwasher +1 Pip',
		target: (ctx) => placeStepTarget(ctx, 2, { type: 'table', index: 0 }),
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'table' && a.space.index === 0,
			nudge: 'Tap a 2 in your tray, then tap your Guest at the first table.'
		},
		completeWhen: ({ pub, me }) => hasDieAt(pub, me, { type: 'table', index: 0 })
	},
	{
		id: 'e2-plan-rest',
		kind: 'action',
		title: 'Place your other 3 dice',
		body: 'Place your other two 2s on the two Regular-2 tables (4 more Thalers), and place your 1 on the Brewer (+1 Beer).',
		target: (ctx) => {
			if (!hasDieAt(ctx.pub, ctx.me, { type: 'table', index: 1 })) {
				return placeStepTarget(ctx, 2, { type: 'table', index: 1 });
			}
			if (!hasDieAt(ctx.pub, ctx.me, { type: 'table', index: 2 })) {
				return placeStepTarget(ctx, 2, { type: 'table', index: 2 });
			}
			return placeStepTarget(ctx, 1, { type: 'brewer' });
		},
		guard: {
			allowAction: (a) =>
				a.type === 'place' &&
				(a.space.type === 'brewer' ||
					(a.space.type === 'table' && (a.space.index === 1 || a.space.index === 2))),
			nudge: 'Place both 2s on the Regular-2 tables and your 1 on the Brewer.'
		},
		completeWhen: ({ pub, me }) =>
			hasDieAt(pub, me, { type: 'table', index: 1 }) &&
			hasDieAt(pub, me, { type: 'table', index: 2 }) &&
			diceCountAt(pub, me, 'brewer') === 1
	},
	{
		id: 'e2-ready',
		kind: 'action',
		title: 'Ready for Evening 2 Serve',
		body: 'Tap Ready. Ada holds the start mug this evening, so she serves first—then it’s your turn!',
		target: 'ready',
		guard: {
			allowAction: (a) => a.type === 'ready',
			nudge: 'Tap Ready in the top bar.'
		},
		completeWhen: ({ pub, me }) => pub.phase === 'serve' && pub.serving === me
	},

	// === EVENING 2: SERVE ===
	{
		id: 'e2-collect',
		kind: 'action',
		title: 'Collect your Evening 2 dice',
		body: 'Click all 4 placed dice to collect 7 Thalers (8 total with your Safe!) and 3 Beer (including +2 from your Barbacks).',
		target: (ctx) => nextPlacedTarget(ctx),
		guard: {
			allowAction: (a) => a.type === 'remove',
			nudge: 'Click each placed die on your board.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].dice.every((d) => d.at === null)
	},
	{
		id: 'e2-flip-safe',
		kind: 'action',
		title: 'Flip your Safe tile (+10 VP Noble!)',
		body: 'Flipping any tavern tile permanently upgrades it AND puts a 10-point Noble onto the top of your deck! Tap the Safe tile (6 Thalers) to upgrade it to hold 5 Thalers, then Confirm.',
		badge: 'Upgrade + 10 VP Noble',
		target: (ctx) => (ctx.draft?.draft ? 'prompt-confirm' : 'tile:safe'),
		guard: {
			allowAction: (a) => a.type === 'upgrade' && a.tile === 'safe',
			nudge: 'Tap the Safe tile in your kitchen (6 Thalers), then Confirm.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].upgraded[5]
	},
	{
		id: 'e2-done',
		kind: 'action',
		title: 'Save Beer & end Evening 2',
		body: 'Tap End turn. Keep your 2 Thalers and 2 Beer stored for the final evening—you’ll use that Beer to recruit a second 10-point Noble!',
		target: 'done',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Tap End turn in the top bar.'
		},
		completeWhen: ({ pub }) => pub.turn >= 3
	},

	// === EVENING 3 (FINAL EVENING — GOAL TRACKER ACTIVE) ===
	{
		id: 'e3-bonus',
		kind: 'action',
		title: 'Final Evening! Take +1 extra die',
		body: 'Evening 3 is the last evening before final scoring. Check your Goals on the right! Choose +1 extra coloured die to power a huge Beer turn.',
		badge: 'Final Evening',
		showGoals: true,
		target: 'bonus:0',
		guard: {
			allowAction: (a) => a.type === 'choose' && a.option === 0,
			nudge: 'Tap the +1 die Moon bonus in the top bar.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draw'
	},
	{
		id: 'e3-keep',
		kind: 'action',
		title: 'Your 10-VP Noble arrives!',
		body: 'Your Noble sat right at Table 1! Your deck also reshuffled and drew your Brewer, Server (2 coloured dice total!), and both Barbacks. Tap Keep.',
		showGoals: true,
		target: 'keep',
		guard: {
			allowAction: (a) => a.type === 'keep',
			nudge: 'Tap Keep to lock in this draw.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draft'
	},

	// === EVENING 3: DRAFT ===
	{
		id: 'e3-draft-0',
		kind: 'action',
		title: 'Draft a 6 for mega Beer',
		body: 'Your two coloured dice rolled 6 and 1! Take this white 6 too—three dice on your Brewer will yield 6 Beer by themselves!',
		badge: 'Coaster Draft 1/4',
		showGoals: true,
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 6, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 1
	},
	{
		id: 'e3-draft-1',
		kind: 'action',
		title: 'Draft the 4 for your Barrel',
		body: 'Take the 4—any die on your Barrel pays +1 Beer, pushing you well past the 9 Beer needed for a Noble!',
		badge: 'Coaster Draft 2/4',
		showGoals: true,
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 4, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 2
	},
	{
		id: 'e3-draft-2',
		kind: 'action',
		title: 'Draft a 2 for your Noble',
		body: 'Nobles take a 2 and pay 2 Thalers (and multiple Nobles can even stack at one table). Take the 2!',
		badge: 'Coaster Draft 3/4',
		showGoals: true,
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 2, then confirm.'
		},
		completeWhen: ({ pub }) => pub.round >= 3
	},
	{
		id: 'e3-draft-3',
		kind: 'action',
		title: 'Take the last 2',
		body: 'Take the remaining 2 for your other Regular-2 table.',
		badge: 'Coaster Draft 4/4',
		showGoals: true,
		target: (ctx) => draftTarget(ctx, 0),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Pick the 2, then confirm.'
		},
		completeWhen: ({ pub }) => pub.phase === 'plan'
	},

	// === EVENING 3: PLAN ===
	{
		id: 'e3-plan-beer',
		kind: 'action',
		title: 'Brew 7 Beer on Brewer & Barrel',
		body: 'Place your 6, 1, and 6 on the Brewer (6 Beer!), and place your 4 on the Barrel (+1 Beer). With 2 stored Beer and 2 Barbacks, you’ll hit 11 Beer!',
		showGoals: true,
		target: (ctx) => {
			const p = ctx.pub.players[ctx.me];
			const looseBrewer = p.dice.find((d) => d.at === null && (d.value === 6 || d.value === 1));
			if (looseBrewer) return placeStepTarget(ctx, looseBrewer.value, { type: 'brewer' });
			return placeStepTarget(ctx, 4, { type: 'barrel' });
		},
		guard: {
			allowAction: (a) =>
				a.type === 'place' && (a.space.type === 'brewer' || a.space.type === 'barrel'),
			nudge: 'Place your 6s and 1 on the Brewer, and your 4 on the Barrel.'
		},
		completeWhen: ({ pub, me }) =>
			diceCountAt(pub, me, 'brewer') === 3 && diceCountAt(pub, me, 'barrel') === 1
	},
	{
		id: 'e3-plan-tables',
		kind: 'action',
		title: 'Serve your Noble & Regular',
		body: 'Place your two 2s on your Noble (Table 1) and your Regular-2 (Table 3) for 4 Thalers.',
		showGoals: true,
		target: (ctx) => {
			if (!hasDieAt(ctx.pub, ctx.me, { type: 'table', index: 0 })) {
				return placeStepTarget(ctx, 2, { type: 'table', index: 0 });
			}
			return placeStepTarget(ctx, 2, { type: 'table', index: 2 });
		},
		guard: {
			allowAction: (a) =>
				a.type === 'place' &&
				a.space.type === 'table' &&
				(a.space.index === 0 || a.space.index === 2),
			nudge: 'Place your two 2s on the Noble (Table 1) and the Regular-2 (Table 3).'
		},
		completeWhen: ({ pub, me }) =>
			hasDieAt(pub, me, { type: 'table', index: 0 }) &&
			hasDieAt(pub, me, { type: 'table', index: 2 })
	},
	{
		id: 'e3-ready',
		kind: 'action',
		title: 'Lock in your final plan',
		body: 'All 6 dice placed! Tap Ready to start the final Serve phase.',
		showGoals: true,
		target: 'ready',
		guard: {
			allowAction: (a) => a.type === 'ready',
			nudge: 'Tap Ready in the top bar.'
		},
		completeWhen: ({ pub }) => pub.phase === 'serve'
	},

	// === EVENING 3: SERVE ===
	{
		id: 'e3-collect',
		kind: 'action',
		title: 'Collect all 6 dice',
		body: 'Click every placed die on your board to collect 11 Beer and 6 Thalers!',
		showGoals: true,
		target: (ctx) => nextPlacedTarget(ctx),
		guard: {
			allowAction: (a) => a.type === 'remove',
			nudge: 'Click each placed die on your board.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].dice.every((d) => d.at === null)
	},
	{
		id: 'e3-recruit-noble',
		kind: 'action',
		title: 'Recruit a 10-VP Noble (9 Beer)!',
		body: 'Tap Recruit Nobles on your left action bar, choose 1 Noble for 9 Beer, and Confirm. That’s another 10 victory points straight into your deck!',
		badge: '+10 VP',
		showGoals: true,
		target: (ctx) => {
			if (ctx.draft?.draft) return 'prompt-confirm';
			if (ctx.draft?.choices) return 'choice:0';
			return 'act:nobles';
		},
		guard: {
			allowAction: (a) => a.type === 'nobles' && a.count === 1,
			nudge: 'Tap Recruit Nobles on the left bar, select 1 Noble for 9 Beer, and Confirm.'
		},
		completeWhen: ({ pub }) => pub.nobles <= 59
	},
	{
		id: 'e3-buy-table',
		kind: 'action',
		title: 'Buy a Table for +2 VP',
		body: 'Spend 5 of your 6 Thalers to buy a Table card from the Market—it adds 2 more victory points to your final deck!',
		badge: '+2 VP',
		showGoals: true,
		target: (ctx) => (ctx.draft?.draft ? 'prompt-confirm' : 'tavern:table'),
		guard: {
			allowAction: (a) => a.type === 'buy' && a.kind === 'table',
			nudge: 'Tap Table in the Market (5 Thalers), then Confirm.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].bought[3]
	},
	{
		id: 'e3-done',
		kind: 'action',
		title: 'End your final turn',
		body: 'Tap End turn! Ada will take her last turn, then every card in both decks and discards is counted for victory points.',
		showGoals: true,
		target: 'done',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Tap End turn in the top bar.'
		},
		completeWhen: ({ pub }) => pub.phase === 'over'
	}
];

// ---- Goal Tracker (active on Evening 3) -------------------------------------------------------

const GOALS: TutorialGoal<PublicView>[] = [
	{
		id: 'seat-noble',
		label: 'Seat your 10-VP Noble',
		progress: (pub, me) => {
			const seated = pub.players[me]?.tables.some((t) => t?.face === 5) ?? false;
			const done = seated || pub.phase === 'over';
			return { done, detail: done ? 'Seated' : 'Drawing…' };
		}
	},
	{
		id: 'recruit-noble',
		label: 'Recruit a Noble (9 Beer)',
		progress: (pub, me) => {
			// Starting nobles = 61; 1 taken via Safe flip (60); recruiting 1 drops supply to 59.
			const done = pub.nobles <= 59;
			const beer = pub.players[me]?.beer ?? 0;
			return { done, detail: done ? 'Done' : `${beer}/9 Beer` };
		}
	},
	{
		id: 'win',
		label: 'Finish ahead of Ada',
		progress: (pub, me) => {
			const myScore = pub.players[me]?.score;
			const oppScore = pub.players[1 - me]?.score;
			if (pub.phase === 'over' && myScore != null && oppScore != null) {
				return { done: myScore > oppScore, detail: `${myScore} – ${oppScore} VP` };
			}
			return { done: false, detail: 'Counted after E3' };
		}
	}
];

export const taproomTutorial: TutorialDef<PublicView, PrivateView, Action, TaproomDraft> = {
	id: 'taproom-basics',
	game: 'taproom',
	title: 'Learn Taproom',
	summary:
		'Draft dice from coasters, serve guests for Thalers and Beer, boost dice with Dishwashers, flip tiles for Nobles, and build the highest-scoring deck.',
	duration: '6 min',
	seats: 2,
	humanSeat: 0,
	botNames: ['Ada'],
	dock: { coach: 'bottom-right', goals: 'mid-right' },
	config: { turns: 3 },
	script: {
		shuffles: [
			GUEST_DRAW_SHUFFLE,
			SEAT0_START_SHUFFLE,
			SEAT1_START_SHUFFLE,
			SEAT0_E3_SHUFFLE,
			SEAT1_E3_SHUFFLE
		],
		randoms: [
			// E1 coloured (1 die: Seat 0 Server -> 2)
			1,
			// E1 white (8 dice: Seat 0 coaster [1,5,4,3], Ada coaster [6,2,2,3])
			0, 4, 3, 2, 5, 1, 1, 2,
			// E2 white (0 coloured dice; Seat 0 coaster [2,1,4,5], Ada coaster [2,2,3,4])
			1, 0, 3, 4, 1, 1, 2, 3,
			// E3 coloured (3 dice: Seat 0 gets 6 & 1, Ada gets 3)
			5, 0, 2,
			// E3 white (8 dice: Seat 0 coaster [6,2,3,4], Ada coaster [2,4,5,2])
			5, 1, 2, 3, 1, 3, 4, 1
		]
	},
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: GOALS,
	learned: [
		'Drawing cards until tables fill, and using Counter Guests to Keep or Redo',
		'Drafting white dice from passing coasters alongside coloured Server dice',
		'Boosting dice by +1 pip with Dishwashers to fit higher-value Guests',
		'Advancing on the Monastery Track for free cards and bonuses',
		'Flipping Tavern tiles and spending 9 Beer to add 10-VP Nobles to your deck'
	]
};
