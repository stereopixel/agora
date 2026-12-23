/**
 * Taproom interactive tutorial, "Learn Taproom": a scripted game of 3 evenings against Ada.
 * - Evening 1: guests, taking dice, placing them, collecting, a Tavern card, a guest won over.
 * - Evening 2: the Moon's gift, new cards arriving, lifting a die, improving a tile.
 * - Evening 3: the same again with less help, a Noble for Beer, and the count.
 * Each step names one thing to do and why, and points at it.
 */
import type { Action, PrivateView, PublicView, Space } from '#lib/engine/taproom.js';
import type { Staged } from '#lib/games/taproom/planner.svelte.js';
import type { BotMove, StepContext, TutorialDef, TutorialGoal, TutorialStep } from '../types.js';

/** What the learner has in hand at the table (`Planner`). */
export interface TaproomDraft {
	die: number | null;
	aim: Space | null;
	pick: number | null;
	staged: Staged | null;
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

/** The loose die of `value` to pick up, then the place it goes. */
function placeStepTarget(ctx: Ctx, value: number, space: Space): string | null {
	const p = ctx.pub.players[ctx.me];
	const held = p?.dice.find((x) => x.id === ctx.draft?.die);
	if (held && held.value === value && held.at === null) return spaceTarget(space);
	const die = p?.dice.find((d) => d.at === null && d.value === value);
	return die ? `die:${die.id}` : spaceTarget(space);
}

/** The first die on your coaster, then the bar's Take. */
const draftTarget = (ctx: Ctx): string => (ctx.draft?.pick === 0 ? 'prompt-confirm' : 'coaster:0');

/** What to press, then the bar's confirm once it is waiting. */
const thenConfirm =
	(at: string) =>
	(ctx: Ctx): string =>
		ctx.draft?.staged ? 'prompt-confirm' : at;

const allCollected = ({ pub, me }: Ctx) => pub.players[me].dice.every((d) => d.at === null);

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
	// === THE TAVERN ===
	{
		id: 'welcome',
		kind: 'explain',
		title: 'Welcome to Taproom',
		body: 'You run a tavern. Give your guests the dice they want, spend what they pay, and end with the most points in your deck. A game is 8 evenings; this one is 3.',

		nextLabel: "Let's open"
	},
	{
		id: 'hud-tables',
		kind: 'explain',
		title: 'Your guests',
		body: 'Tonight’s guests come from your deck. Each wants one number, shown on their card, and pays the Thalers beside it.',
		target: 'tables-row',
		nextLabel: 'Next'
	},
	{
		id: 'hud-you',
		kind: 'explain',
		title: 'What you hold',
		body: 'Thalers buy cards and improve your tavern. Beer wins over better guests. Your points so far are here too.',
		target: 'my-mat',
		nextLabel: 'Next'
	},
	// === EVENING 1 ===
	{
		id: 'e1-keep',
		kind: 'action',
		title: 'Keep these guests',
		body: 'Two pay 2 Thalers and one pays 1. A Counter Guest could swap them all for a new draw, but these are fine.',

		target: 'keep',
		guard: {
			allowAction: (a) => a.type === 'keep',
			nudge: 'Press Keep them.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draft'
	},
	{
		id: 'e1-draft-0',
		kind: 'action',
		title: 'Take the 1',
		body: 'Everyone takes one die, then the coasters pass left. A 1 or a 6 brews Beer. Tap the 1, then Take the 1.',

		target: draftTarget,
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Take the first die on your coaster.'
		},
		completeWhen: ({ pub }) => pub.round >= 1
	},
	{
		id: 'e1-draft-1',
		kind: 'action',
		title: 'Take the 6',
		body: 'This was Ada’s coaster. You drew a Brewer card, so each die on the Brewer makes 2 Beer.',

		target: draftTarget,
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Take the first die on your coaster.'
		},
		completeWhen: ({ pub }) => pub.round >= 2
	},
	{
		id: 'e1-draft-2',
		kind: 'action',
		title: 'Take the 5',
		body: 'A 5 sends your Monk along the Monastery, where the spaces give gifts.',

		target: draftTarget,
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Take the first die on your coaster.'
		},
		completeWhen: ({ pub }) => pub.round >= 3
	},
	{
		id: 'e1-draft-3',
		kind: 'action',
		title: 'Take the last die',
		body: 'A 2. Your coloured die, from the Server card you drew, is a 2 as well: one for each guest who wants a 2.',

		target: draftTarget,
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Take the first die on your coaster.'
		},
		completeWhen: ({ pub }) => pub.phase === 'plan'
	},
	{
		id: 'e1-plan-tables',
		kind: 'action',
		title: 'Serve two guests',
		body: 'Tap a 2, then a guest who wants it. Do the same with the other 2.',

		target: (ctx) =>
			placeStepTarget(ctx, 2, {
				type: 'table',
				index: hasDieAt(ctx.pub, ctx.me, { type: 'table', index: 0 }) ? 1 : 0
			}),
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'table' && a.space.index <= 1,
			nudge: 'Put your 2s on the first two guests.'
		},
		completeWhen: ({ pub, me }) =>
			hasDieAt(pub, me, { type: 'table', index: 0 }) &&
			hasDieAt(pub, me, { type: 'table', index: 1 })
	},
	{
		id: 'e1-plan-brewer',
		kind: 'action',
		title: 'Brew some Beer',
		body: 'The Brewer takes as many 1s and 6s as you like. Put both there.',

		target: (ctx) => {
			const loose1 = ctx.pub.players[ctx.me].dice.some((d) => d.value === 1 && !d.at);
			return placeStepTarget(ctx, loose1 ? 1 : 6, { type: 'brewer' });
		},
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'brewer',
			nudge: 'Put the 1 and the 6 on the Brewer.'
		},
		completeWhen: ({ pub, me }) => diceCountAt(pub, me, 'brewer') === 2
	},
	{
		id: 'e1-plan-monk',
		kind: 'action',
		title: 'Send the Monk',
		body: 'The 5 goes on the Monk: 1 space along the strip at the top.',

		target: (ctx) => placeStepTarget(ctx, 5, { type: 'monk' }),
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'monk',
			nudge: 'Put the 5 on the Monk.'
		},
		completeWhen: ({ pub, me }) => diceCountAt(pub, me, 'monk') === 1
	},
	{
		id: 'e1-ready',
		kind: 'action',
		title: 'Start serving',
		body: 'Every die has its place.',

		target: 'ready',
		guard: {
			allowAction: (a) => a.type === 'ready',
			nudge: 'Press Ready to serve.'
		},
		completeWhen: ({ pub }) => pub.phase === 'serve'
	},
	{
		id: 'e1-collect',
		kind: 'action',
		title: 'Collect all',
		body: 'Every die pays: Thalers from the guests, Beer from the Brewer, a step from the Monk.',

		target: 'collect',
		guard: {
			allowAction: (a) => a.type === 'remove',
			nudge: 'Press Collect all.'
		},
		completeWhen: allCollected
	},
	{
		id: 'e1-buy-dishwasher',
		kind: 'action',
		title: 'Buy a Dishwasher',
		body: 'What you can afford is lit. A Dishwasher lifts a die by 1. New cards go on top of your deck, so it works tomorrow.',

		target: thenConfirm('tavern:dishwasher'),
		guard: {
			allowAction: (a) => a.type === 'buy' && a.kind === 'dishwasher',
			nudge: 'Tap Dishwasher, then pay in the bar.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].bought[1]
	},
	{
		id: 'e1-recruit-guest',
		kind: 'action',
		title: 'Win over a guest',
		body: 'This one costs 4 Beer, is worth 3 points, and moves your Monk 1 space right now.',

		target: thenConfirm('guest:117'),
		guard: {
			allowAction: (a) => a.type === 'recruit' && a.card === 117,
			nudge: 'Tap the marked guest, then pay in the bar.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].recruited
	},
	{
		id: 'e1-done',
		kind: 'action',
		title: 'Close for tonight',
		body: 'That step reached a gift: a free Barback card. You can keep 2 Thalers and 2 Beer overnight; the rest is lost.',

		target: 'done',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Press Close.'
		},
		completeWhen: ({ pub }) => pub.phase !== 'serve' || pub.serving !== 0
	},
	{
		id: 'e1-ada',
		kind: 'observe',
		title: 'Ada serves',
		body: 'You take turns to serve, then a new evening starts for everyone.',
		completeWhen: ({ pub }) => pub.turn >= 2
	},
	// === EVENING 2 ===
	{
		id: 'e2-bonus',
		kind: 'action',
		title: 'The Moon’s gift',
		body: 'Each evening starts with one. Take the Barback: every Barback you draw pours 1 Beer without a die.',

		target: thenConfirm('bonus:1'),
		guard: {
			allowAction: (a) => a.type === 'choose' && a.option === 1,
			nudge: 'Tap the Barback card, then Take it.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draw'
	},
	{
		id: 'e2-keep',
		kind: 'action',
		title: 'Your new cards are here',
		body: 'Your new guest, the Dishwasher and two Barbacks all came off the top of your deck. A Table card adds a fourth table. Keep them.',

		target: 'keep',
		guard: {
			allowAction: (a) => a.type === 'keep',
			nudge: 'Press Keep them.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draft'
	},
	{
		id: 'e2-draft',
		kind: 'action',
		title: 'Take four dice',
		body: 'Take the first die each time. Your tavern marks where a die would fit, so you can compare before you take it.',

		target: draftTarget,
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Take the first die on your coaster.'
		},
		completeWhen: ({ pub }) => pub.phase === 'plan'
	},
	{
		id: 'e2-plan-boost',
		kind: 'action',
		title: 'Lift a 2 to a 3',
		body: 'Your new guest wants a 3 and you have none. The Dishwasher lifts a 2 for you: put it on that guest.',

		target: (ctx) => placeStepTarget(ctx, 2, { type: 'table', index: 0 }),
		guard: {
			allowAction: (a) => a.type === 'place' && a.space.type === 'table' && a.space.index === 0,
			nudge: 'Put a 2 on the first guest.'
		},
		completeWhen: ({ pub, me }) => hasDieAt(pub, me, { type: 'table', index: 0 })
	},
	{
		id: 'e2-plan-rest',
		kind: 'action',
		title: 'Place the other three',
		body: 'A 2 for each guest who wants one, and the 1 on the Brewer.',

		target: (ctx) => {
			for (const index of [1, 2])
				if (!hasDieAt(ctx.pub, ctx.me, { type: 'table', index }))
					return placeStepTarget(ctx, 2, { type: 'table', index });
			return placeStepTarget(ctx, 1, { type: 'brewer' });
		},
		guard: {
			allowAction: (a) =>
				a.type === 'place' &&
				(a.space.type === 'brewer' ||
					(a.space.type === 'table' && (a.space.index === 1 || a.space.index === 2))),
			nudge: 'Put the 2s on the second and third guests and the 1 on the Brewer.'
		},
		completeWhen: ({ pub, me }) =>
			[1, 2].every((index) => hasDieAt(pub, me, { type: 'table', index })) &&
			diceCountAt(pub, me, 'brewer') === 1
	},
	{
		id: 'e2-ready',
		kind: 'action',
		title: 'Ready',
		body: 'Who serves first changes every evening. Tonight it is Ada.',

		target: 'ready',
		guard: {
			allowAction: (a) => a.type === 'ready',
			nudge: 'Press Ready to serve.'
		},
		completeWhen: ({ pub, me }) => pub.ready[me] || pub.phase === 'serve'
	},
	{
		id: 'e2-ada',
		kind: 'observe',
		title: 'Ada serves first',
		body: 'Her dice pay one after another, as yours do.',
		completeWhen: ({ pub, me }) => pub.phase === 'serve' && pub.serving === me
	},
	{
		id: 'e2-collect',
		kind: 'action',
		title: 'Collect all',
		body: 'With the Thaler you kept, that makes 8.',

		target: 'collect',
		guard: {
			allowAction: (a) => a.type === 'remove',
			nudge: 'Press Collect all.'
		},
		completeWhen: allCollected
	},
	{
		id: 'e2-improve-safe',
		kind: 'action',
		title: 'Improve the Safe',
		body: 'The best buy of all: it keeps 5 Thalers from now on, and every improvement puts a Noble worth 10 points on your deck.',
		badge: '10 points',
		target: thenConfirm('improve:safe'),
		guard: {
			allowAction: (a) => a.type === 'upgrade' && a.tile === 'safe',
			nudge: 'Tap the Safe’s price, then pay in the bar.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].upgraded[5]
	},
	{
		id: 'e2-done',
		kind: 'action',
		title: 'Close for tonight',
		body: 'Keep 2 Beer for tomorrow. You will want them.',

		target: 'done',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Press Close.'
		},
		completeWhen: ({ pub }) => pub.turn >= 3
	},
	// === EVENING 3 ===
	{
		id: 'e3-bonus',
		kind: 'action',
		title: 'The last evening',
		body: 'Your goals are listed now. Take the extra die.',
		showGoals: true,
		target: thenConfirm('bonus:0'),
		guard: {
			allowAction: (a) => a.type === 'choose' && a.option === 0,
			nudge: 'Tap the extra die, then Take it.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draw'
	},
	{
		id: 'e3-keep',
		kind: 'action',
		title: 'Your Noble is here',
		body: 'Nobles want a 2 and pay 2. What matters is the 10 points on the card. Keep them.',
		showGoals: true,
		target: 'keep',
		guard: {
			allowAction: (a) => a.type === 'keep',
			nudge: 'Press Keep them.'
		},
		completeWhen: ({ pub }) => pub.phase === 'draft'
	},
	{
		id: 'e3-draft',
		kind: 'action',
		title: 'Aim for 9 Beer',
		body: '9 Beer wins over another Noble. Take the first die each time: a 6 for the Brewer, a 4 for the Barrel, and two 2s.',
		showGoals: true,
		target: draftTarget,
		guard: {
			allowAction: (a) => a.type === 'pick' && a.index === 0,
			nudge: 'Take the first die on your coaster.'
		},
		completeWhen: ({ pub }) => pub.phase === 'plan'
	},
	{
		id: 'e3-plan',
		kind: 'action',
		title: 'Place all six',
		body: 'The 6s and the 1 on the Brewer, the 4 on the Barrel, a 2 for the Noble and a 2 for the last guest.',
		showGoals: true,
		target: (ctx) => {
			const loose = ctx.pub.players[ctx.me].dice.filter((d) => d.at === null);
			const brew = loose.find((d) => d.value === 6 || d.value === 1);
			if (brew) return placeStepTarget(ctx, brew.value, { type: 'brewer' });
			if (loose.some((d) => d.value === 4)) return placeStepTarget(ctx, 4, { type: 'barrel' });
			const index = hasDieAt(ctx.pub, ctx.me, { type: 'table', index: 0 }) ? 2 : 0;
			return placeStepTarget(ctx, 2, { type: 'table', index });
		},
		guard: {
			allowAction: (a) => {
				if (a.type !== 'place') return false;
				const { space } = a;
				return space.type === 'table'
					? space.index === 0 || space.index === 2
					: space.type === 'brewer' || space.type === 'barrel';
			},
			nudge: '6s and 1 on the Brewer, 4 on the Barrel, 2s on the Noble and the last guest.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].dice.every((d) => d.at !== null)
	},
	{
		id: 'e3-ready',
		kind: 'action',
		title: 'Start serving',
		body: 'You serve first tonight.',
		showGoals: true,
		target: 'ready',
		guard: {
			allowAction: (a) => a.type === 'ready',
			nudge: 'Press Ready to serve.'
		},
		completeWhen: ({ pub }) => pub.phase === 'serve'
	},
	{
		id: 'e3-collect',
		kind: 'action',
		title: 'Collect all',
		body: '11 Beer and 6 Thalers are on the way.',
		showGoals: true,
		target: 'collect',
		guard: {
			allowAction: (a) => a.type === 'remove',
			nudge: 'Press Collect all.'
		},
		completeWhen: allCollected
	},
	{
		id: 'e3-noble',
		kind: 'action',
		title: 'Win over a Noble',
		body: '9 Beer for 10 points.',
		badge: '10 points',
		showGoals: true,
		target: thenConfirm('noble:1'),
		guard: {
			allowAction: (a) => a.type === 'nobles' && a.count === 1,
			nudge: 'Tap ×1 beside Nobles, then pay in the bar.'
		},
		completeWhen: ({ pub }) => pub.nobles <= 59
	},
	{
		id: 'e3-buy-table',
		kind: 'action',
		title: 'Spend the rest',
		body: 'It is the last evening, so only points count. A Table card is worth 2.',
		showGoals: true,
		target: thenConfirm('tavern:table'),
		guard: {
			allowAction: (a) => a.type === 'buy' && a.kind === 'table',
			nudge: 'Tap Table, then pay in the bar.'
		},
		completeWhen: ({ pub, me }) => pub.players[me].bought[3]
	},
	{
		id: 'e3-done',
		kind: 'action',
		title: 'Close for good',
		body: 'Ada serves once more, then every card in both decks is counted.',
		showGoals: true,
		target: 'done',
		guard: {
			allowAction: (a) => a.type === 'done',
			nudge: 'Press Close.'
		},
		completeWhen: ({ pub, me }) => pub.phase === 'over' || pub.serving !== me
	},
	{
		id: 'e3-ada',
		kind: 'observe',
		title: 'The last count',
		body: 'Every card in your deck scores what it says.',
		showGoals: true,
		completeWhen: ({ pub }) => pub.phase === 'over'
	}
];

// ---- Goals, listed on evening 3 ---------------------------------------------------------------

const GOALS: TutorialGoal<PublicView>[] = [
	{
		id: 'seat-noble',
		label: 'A Noble at your table',
		progress: (pub, me) => {
			const seated = pub.players[me]?.tables.some((t) => t?.face === 5) ?? false;
			const done = seated || pub.phase === 'over';
			return { done, detail: done ? 'Seated' : 'Not yet' };
		}
	},
	{
		id: 'recruit-noble',
		label: 'Win over a Noble',
		progress: (pub, me) => {
			// Starting nobles = 61; 1 taken for the Safe (60); winning 1 over leaves 59.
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
				return { done: myScore > oppScore, detail: `${myScore} to ${oppScore}` };
			}
			return { done: false, detail: 'Counted at the end' };
		}
	}
];

export const taproomTutorial: TutorialDef<PublicView, PrivateView, Action, TaproomDraft> = {
	id: 'taproom-basics',
	game: 'taproom',
	title: 'Learn Taproom',
	summary:
		'Three evenings behind the bar: take dice, serve guests, and turn what they pay into a better tavern and a deck full of Nobles.',
	duration: '6 min',
	seats: 2,
	humanSeat: 0,
	botNames: ['Ada'],
	goalsDock: 'mid-right',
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
		'Guests come from your deck; each wants one number and pays for it',
		'Take one die, pass the coaster, and place all your dice before anyone serves',
		'A Dishwasher lifts a die by 1; the Brewer takes any number of 1s and 6s',
		'New cards go on top of your deck, so they work the next evening',
		'Every improved tile, and every 9 Beer, can bring a Noble worth 10 points'
	]
};
