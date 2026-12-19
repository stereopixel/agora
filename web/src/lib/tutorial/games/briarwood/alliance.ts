/**
 * Briarwood Tutorial 3: Woodland Alliance.
 *
 * Teaches the Alliance's insurgent loop in a 3-player match (You vs. Ada [Marquise] &
 * Bram [Eyrie]): starting with 3 Supporters and 0 warriors, Stirring Unrest for escalating VP,
 * Crafting with Unrest, Rallying Supporters, triggering Outrage, staging an Uprising (Revolt),
 * Drilling Captains, and running Dusk Military Operations (Night Move, Recruit, Organise).
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import type { BotMove, TutorialDef } from '../../types.js';
import {
	BRIARWOOD_DOCK,
	buildQuestDeck,
	buildRuinDeck,
	buildSharedDeck,
	confirmOr,
	craftTarget,
	handCard,
	type BWCtx,
	type BWStep,
	type BriarwoodDraft
} from './common.js';

const DECK = buildSharedDeck(
	3,
	[
		// p0 (Alliance, 0,1,2): Long Walk (11, 1xRab +1VP), Harvest Fair (12, 2xRab +3VP), Rabbit Kettle (18, Rab -> Rally)
		// p1 (Marquise, 3,4,5): Bootmaker (14, Rab -> Outcry!), Smithy (21, Fox), Patched Rucksack (25, Fox)
		// p2 (Eyrie,    6,7,8): Walking Boots (30, Fox), Fox Steel (24, Fox), Mouse Bow (33, Mouse)
		// Alliance supporters (9,10,11): Hidden Pack (19, Rab), Mouse Kettle (38, Mouse), Night Runners (9, Bird)
		11,
		12, 18, 14, 21, 25, 30, 24, 33, 19, 38, 9,
		// Draws: p0 Dusk 1 (12) -> Rabbit Exchange (13, Rab -> Drill), p1 (13) -> 37, p2 (14) -> 5,
		//        p0 Dusk 2 (15,16) -> Fox Kettle (27, 1xMouse +2VP), Trail Boots (41)
		13, 37, 5, 27, 41, 3, 36
	]
);

const RANDOMS = [0, 1, 2, ...Array<number>(12).fill(0), 3, 0, 2, 0];

const BOT_MOVES: BotMove<Action>[] = [
	{ ply: 0, seat: 2, action: { type: 'pick', faction: 'eyrie' } },
	{ ply: 1, seat: 1, action: { type: 'pick', faction: 'marquise' } },
	{ ply: 3, seat: 1, action: { type: 'placeDam', glade: 0 } },
	{ ply: 4, seat: 1, action: { type: 'placeWorks', works: 'mill', glade: 0 } },
	{ ply: 5, seat: 1, action: { type: 'placeWorks', works: 'workshop', glade: 1 } },
	{ ply: 6, seat: 1, action: { type: 'placeWorks', works: 'lodge', glade: 4 } },
	{ ply: 7, seat: 2, action: { type: 'lord', lord: 'architect' } },
	// Ada Turn 1: Marches into your Rabbit Unrest in g1 -> triggers Outrage (gives Rabbit card 3 to Supporters!).
	{ ply: 14, seat: 1, action: { type: 'march', moves: [{ from: 0, to: 1, count: 1 }] } },
	{ ply: 15, seat: 1, action: { type: 'outcry', card: 3, face: null } },
	{ ply: 16, seat: 1, action: { type: 'next' } },
	// Bram Turn 1 (Eyrie): simple Edict turn.
	{
		ply: 17,
		seat: 2,
		action: { type: 'edict', cards: [{ card: 6, face: 30, column: 'recruit' }] }
	},
	{
		ply: 18,
		seat: 2,
		action: { type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 19,
		seat: 2,
		action: { type: 'edictRecruit', slot: { card: 6, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 20,
		seat: 2,
		action: {
			type: 'edictMove',
			slot: { card: null, column: 'move' },
			step: { from: 11, to: 9, count: 2 }
		}
	},
	{ ply: 21, seat: 2, action: { type: 'next' } },
	// Ada declines Mend after your Uprising wipes her cats & Workshop in g1.
	{ ply: 23, seat: 1, action: { type: 'decline' } },
	// Ada Turn 2: recruit + next.
	{ ply: 29, seat: 1, action: { type: 'recruit', glades: [4] } },
	{ ply: 30, seat: 1, action: { type: 'next' } },
	// Bram Turn 2 (Eyrie): simple Edict turn.
	{
		ply: 31,
		seat: 2,
		action: { type: 'edict', cards: [{ card: 7, face: 24, column: 'recruit' }] }
	},
	{
		ply: 32,
		seat: 2,
		action: { type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 33,
		seat: 2,
		action: { type: 'edictRecruit', slot: { card: 6, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 34,
		seat: 2,
		action: { type: 'edictRecruit', slot: { card: 7, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 35,
		seat: 2,
		action: {
			type: 'edictMove',
			slot: { card: null, column: 'move' },
			step: { from: 11, to: 9, count: 2 }
		}
	},
	{ ply: 36, seat: 2, action: { type: 'next' } }
];

const STEPS: BWStep[] = [
	{
		id: 'intro',
		kind: 'explain',
		title: 'The Woodland Alliance',
		body: 'The Alliance begins with zero warriors on the map! Instead, you build a hidden stack of Supporters, spread Unrest for escalating points, spark Uprisings to seize Dens, and run Night Raids at Dusk. First to 10 points wins this tutorial.',
		badge: 'Tutorial goal: 10 pts · full game: 30',
		nextLabel: 'Join the rebellion'
	},
	{
		id: 'hud-rivals',
		kind: 'explain',
		title: 'Two rivals in the woods',
		body: 'Ada (Marquise) and Bram (Eyrie) are fighting for territory on the right. Whenever an enemy moves into or removes your Unrest, Outrage forces them to hand you a matching card for your Supporters!',
		target: 'seat:1'
	},
	{
		id: 'pick-alliance',
		kind: 'action',
		title: 'Claim the Woodland Alliance',
		body: 'Select the Alliance and confirm. You’ll start with 3 Supporters in your Burrow.',
		target: confirmOr('pick:alliance', (d) => d?.draft?.type === 'pick'),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.faction === 'alliance',
			nudge: 'Choose the Alliance and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 3
	},
	{
		id: 'wait-setup',
		kind: 'observe',
		title: 'Ada & Bram set up',
		body: 'Ada places her Marquise Dam & buildings (notice her Workshop in Rabbit Glade 2!) and Bram picks his Eyrie Lord.',
		target: 'glade:1',
		completeWhen: (ctx) => ctx.ply >= 8
	},
	{
		id: 't1-stir-1',
		kind: 'action',
		title: 'Turn 1 · Stir your first Unrest',
		body: 'At Dawn you spend matching Supporters to Stir Unrest. Your first token can go in ANY glade! Tap Rabbit Glade 2 (where Ada built her Workshop) and confirm.',
		badge: '1st Unrest costs 1 Supporter · 0 VP',
		target: confirmOr('glade:1', (d) => d?.draft?.type === 'stir' && d.draft.glade === 1),
		guard: {
			allowAction: (a) => a.type === 'stir' && a.glade === 1,
			nudge: 'Tap Glade 2 (Rabbit) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 9
	},
	{
		id: 't1-stir-2',
		kind: 'action',
		title: 'Spread Unrest to Glade 4 (+1 pt)',
		body: 'Future Unrest must be adjacent to existing Unrest, and each token scores more points! Tap Mouse Glade 4 (spending your Mouse Supporter) and confirm for +1 point.',
		target: confirmOr('glade:3', (d) => d?.draft?.type === 'stir' && d.draft.glade === 3),
		guard: {
			allowAction: (a) => a.type === 'stir' && a.glade === 3,
			nudge: 'Tap Glade 4 (Mouse) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 10
	},
	{
		id: 't1-stir-3',
		kind: 'action',
		title: 'Spread Unrest to Glade 8 (+1 pt)',
		body: 'Your 3rd Supporter is a wild Bird card! Tap Rabbit Glade 8 and confirm for +1 point (2 total).',
		target: confirmOr('glade:7', (d) => d?.draft?.type === 'stir' && d.draft.glade === 7),
		guard: {
			allowAction: (a) => a.type === 'stir' && a.glade === 7,
			nudge: 'Tap Glade 8 (Rabbit) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 11
	},
	{
		id: 't1-craft',
		kind: 'action',
		title: 'Craft with Unrest (+1 pt)',
		body: 'In Day, the Alliance crafts using Unrest tokens on the board! Tap Long Walk (needs 1 Rabbit Unrest) and confirm for +1 point (3 total).',
		target: craftTarget(11),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 11,
			nudge: 'Tap Long Walk and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 12
	},
	{
		id: 't1-rally',
		kind: 'action',
		title: 'Rally a card to your Supporters',
		body: 'To fuel a Rabbit Uprising next turn, tuck a Rabbit card into your Supporters stack! Tap Rally, tap Rabbit Kettle, and confirm.',
		badge: 'Rally: move a hand card into Supporters',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'rally' ? handCard(ctx, 18) : 'act:rally'),
			(d) => d?.draft?.type === 'rally'
		),
		guard: {
			allowAction: (a) => a.type === 'rally' && a.card === 2,
			nudge: 'Tap Rally, pick Rabbit Kettle, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 13
	},
	{
		id: 't1-end',
		kind: 'action',
		title: 'End Day',
		body: 'You have 0 Captains yet, so Dusk simply draws 1 card. Tap End Day.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 14
	},
	{
		id: 'bots-t1',
		kind: 'observe',
		title: 'Outrage feeds your rebellion!',
		body: 'Watch Ada march into your restless Rabbit Glade 2 — Outrage forces her to hand you a Rabbit card straight into your Supporters! Now you have 2 Rabbit Supporters ready for an Uprising.',
		target: 'glade:1',
		completeWhen: (ctx) => ctx.ply >= 22
	},
	{
		id: 't2-uprising',
		kind: 'action',
		title: 'Turn 2 · Stage an Uprising in Glade 2!',
		body: 'Spend 2 matching Supporters in a restless glade to Rise Up: you wipe ALL enemy pieces there (+1 pt for Ada’s Workshop!), place your Rabbit Den + warriors, and promote your first Captain! Tap Glade 2 and confirm.',
		badge: 'Uprising: wipes enemies · places Den + Captain',
		target: confirmOr('glade:1', (d) => d?.draft?.type === 'uprising' && d.draft.glade === 1),
		guard: {
			allowAction: (a) => a.type === 'uprising' && a.glade === 1,
			nudge: 'Tap Glade 2 and confirm to stage your Uprising.'
		},
		completeWhen: (ctx) => ctx.ply >= 23
	},
	{
		id: 't2-uprising-resolve',
		kind: 'observe',
		title: 'The Rabbit Den rises!',
		body: 'Ada’s cats and Workshop are swept away (+1 pt → 4 pts), and 2 Alliance warriors + 1 Captain join the cause.',
		target: 'glade:1',
		completeWhen: (ctx) => ctx.ply >= 24
	},
	{
		id: 't2-craft',
		kind: 'action',
		title: 'Craft Harvest Fair (+3 pts)',
		body: 'With Unrest in both Rabbit Glade 2 and Glade 8, craft Harvest Fair for +3 points (7 total)! Tap Harvest Fair and confirm.',
		target: craftTarget(12),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 12,
			nudge: 'Tap Harvest Fair and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 25
	},
	{
		id: 't2-drill',
		kind: 'action',
		title: 'Drill a second Captain',
		body: 'Each Captain gives you 1 Night Raid action at Dusk. Tap Drill, spend Rabbit Exchange (matching your Rabbit Den), and confirm to promote a 2nd Captain.',
		badge: 'Captains = Dusk Night Raid actions',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'drill' ? handCard(ctx, 13) : 'act:drill'),
			(d) => d?.draft?.type === 'drill'
		),
		guard: {
			allowAction: (a) => a.type === 'drill',
			nudge: 'Tap Drill, pick Rabbit Exchange, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 26
	},
	{
		id: 't2-to-dusk',
		kind: 'action',
		title: 'Enter Dusk for Night Raids',
		body: 'Tap End Day to enter Dusk with 2 Night Raid actions.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 27
	},
	{
		id: 't2-raid-move',
		kind: 'action',
		title: 'Night Move to Glade 4',
		body: 'Tap Night move, send both warriors from Glade 2 → Mouse Glade 4 (so you rule Glade 4!), and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'raidMove') return 'prompt-confirm';
			if (ctx.draft?.mode !== 'raidMove') return 'act:raidMove';
			return ctx.draft.from === 1 ? 'glade:3' : 'glade:1';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'raidMove' && a.step.from === 1 && a.step.to === 3 && a.step.count === 2,
			nudge: 'Tap Night move, send 2 warriors from Glade 2 → Glade 4, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 28
	},
	{
		id: 't2-raid-recruit',
		kind: 'action',
		title: 'Recruit at your Den',
		body: 'Use your 2nd Dusk action to Recruit a warrior back at your Rabbit Den! Tap Recruit, tap Glade 2, and confirm.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'raidRecruit' ? 'glade:1' : 'act:raidRecruit'),
			(d) => d?.draft?.type === 'raidRecruit' && d.draft.glade === 1
		),
		guard: {
			allowAction: (a) => a.type === 'raidRecruit' && a.glade === 1,
			nudge: 'Tap Recruit, then Glade 2, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 29
	},
	{
		id: 'bots-t2',
		kind: 'observe',
		title: 'Ada & Bram take Turn 2',
		body: 'Your Rabbit Den also grants +1 bonus card draw at Dusk! Watch the rivals take their turns.',
		target: 'seat:2',
		completeWhen: (ctx) => ctx.ply >= 37
	},
	{
		id: 't3-craft',
		kind: 'action',
		title: 'Final Turn · Craft Fox Kettle (+2 pts)',
		body: 'Follow the Goal Tracker to hit 10 points! First, craft Fox Kettle using your Mouse Unrest in Glade 4 for +2 points (9 total).',
		showGoals: true,
		target: craftTarget(27),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 27,
			nudge: 'Tap Fox Kettle and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 38
	},
	{
		id: 't3-to-dusk',
		kind: 'action',
		title: 'Head into Dusk for the winning Organise',
		body: 'Tap End Day to use your 2 Captains at Dusk.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 39
	},
	{
		id: 't3-move',
		kind: 'action',
		title: 'Night Move into calm Glade 7',
		body: 'Tap Night move, send 1 warrior from Glade 4 → calm Rabbit Glade 7, and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'raidMove') return 'prompt-confirm';
			if (ctx.draft?.mode !== 'raidMove') return 'act:raidMove';
			return ctx.draft.from === 3 ? 'glade:6' : 'glade:3';
		},
		guard: {
			allowAction: (a) => a.type === 'raidMove' && a.step.from === 3 && a.step.to === 6,
			nudge: 'Tap Night move, send 1 warrior from Glade 4 → Glade 7, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 40
	},
	{
		id: 't3-organise-win',
		kind: 'action',
		title: 'Organise to win! (+1 pt)',
		body: 'Organise turns a warrior in a calm glade straight into an Unrest token — scoring points without spending Supporters! Tap Organise, tap Glade 7, and confirm to hit 10 points and win!',
		badge: 'Organise: warrior → Unrest token + VP',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'organise' ? 'glade:6' : 'act:organise'),
			(d) => d?.draft?.type === 'organise' && d.draft.glade === 6
		),
		guard: {
			allowAction: (a) => a.type === 'organise' && a.glade === 6,
			nudge: 'Tap Organise, then Glade 7, and confirm.'
		},
		completeWhen: (ctx) => ctx.pub.phase.type === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'The Woodland rises! (10 – 0 – 0)',
		body: 'You turned Outrage into Supporters, sparked a Rabbit Uprising, drilled Captains, and closed the match with Organise. Ready for the final base faction? Meet the Vagabond!',
		nextLabel: 'Finish tutorial'
	}
];

export const allianceTutorial: TutorialDef<PublicView, PrivateView, Action, BriarwoodDraft> = {
	id: 'briarwood-alliance',
	game: 'briarwood',
	title: 'Woodland Alliance',
	summary:
		'Spread Unrest from the shadows, profit from enemy Outrage, spark an Uprising to seize a Den, drill Captains, and win with Dusk Night Raids.',
	duration: '6 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Bram'],
	dock: BRIARWOOD_DOCK,
	config: {
		board: 'standard',
		advanced: false,
		riverfolk: false,
		mech: 'off',
		underworld: false,
		winPoints: 10
	},
	script: {
		shuffles: [DECK, buildQuestDeck(), buildRuinDeck()],
		randoms: RANDOMS
	},
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: [
		{
			id: 'craft-kettle',
			label: 'Craft Fox Kettle',
			progress: (pub, me) => ({
				done: pub.players[me].crafted.length >= 3,
				detail: `${pub.players[me].crafted.length}/3 items`
			})
		},
		{
			id: 'organise-glade',
			label: 'Organise Unrest in Glade 7',
			progress: (pub) => ({
				done: pub.glades[6].tokens.includes('unrest'),
				detail: pub.glades[6].tokens.includes('unrest') ? 'Done' : 'Pending'
			})
		},
		{
			id: 'reach-10',
			label: 'Reach 10 victory points',
			progress: (pub, me) => ({
				done: pub.players[me].score >= 10,
				detail: `${pub.players[me].score}/10 pts`
			})
		}
	],
	learned: [
		'Spending matching Supporters at Dawn to Stir Unrest for escalating points',
		'How Outrage forces enemies who enter or clear Unrest to feed your Supporters',
		'Staging an Uprising to wipe enemy pieces, place a Den, and gain a Captain',
		'Using Captains at Dusk for Night Moves, Recruits, and Organise'
	]
};
