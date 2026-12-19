/**
 * Briarwood Tutorial 1 (Start here): The Marquise.
 *
 * Teaches universal Briarwood rules (12 glades & 3 suits, Rule, Dawn/Day/Dusk, Crafting,
 * Movement, Battle, Victory) plus the Marquise's builder engine (Dam, Timber, Mills,
 * Workshops, Lodges, Recruit, Overtime, and Bird-card extra actions) in a 3-turn match to 10 VP.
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
	2,
	[
		// Starting hands: seat 0 (0,1,2) -> Long Walk (11), Harvest Fair (12), Feather Satchel (3)
		//                 seat 1 (3,4,5) -> Smithy (21), Patched Rucksack (25), Walking Boots (30)
		11, 12, 3, 21, 25, 30,
		// Subsequent draws: p0 Dusk 1 -> Fox Steel (24), p1 Dusk 1 -> Rabbit Kettle (18),
		//                   p0 Dusk 2 -> Trail Boots (41)
		24, 18, 41, 9, 19, 37
	]
);

// Turn order [0, 1] (randoms[0..2] = 0, 1), 12 frost placeholders, then battle dice (3, 0).
const RANDOMS = [0, 1, ...Array<number>(12).fill(0), 3, 0, 1, 0, 2, 0];

const BOT_MOVES: BotMove<Action>[] = [
	// Setup: reverse turn order pick -> Ada picks Eyrie first.
	{ ply: 0, seat: 1, action: { type: 'pick', faction: 'eyrie' } },
	// After Marquise places Dam + 3 starting buildings, Ada chooses Architect.
	{ ply: 6, seat: 1, action: { type: 'lord', lord: 'architect' } },
	// Ada Turn 1 (Eyrie): add Fox card to Recruit, recruit 2x in g11, move 2 to g9, end Day.
	{
		ply: 12,
		seat: 1,
		action: { type: 'edict', cards: [{ card: 3, face: 21, column: 'recruit' }] }
	},
	{
		ply: 13,
		seat: 1,
		action: { type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 14,
		seat: 1,
		action: { type: 'edictRecruit', slot: { card: 3, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 15,
		seat: 1,
		action: {
			type: 'edictMove',
			slot: { card: null, column: 'move' },
			step: { from: 11, to: 9, count: 2 }
		}
	},
	{ ply: 16, seat: 1, action: { type: 'next' } },
	// Battle reaction during Marquise Turn 2 (g9): Ada declines ambush.
	{ ply: 20, seat: 1, action: { type: 'decline' } },
	// Ada Turn 2 (Eyrie): add another Fox card to Recruit, recruit 3x in g11, move 2 to g6, end Day.
	{
		ply: 25,
		seat: 1,
		action: { type: 'edict', cards: [{ card: 4, face: 25, column: 'recruit' }] }
	},
	{
		ply: 26,
		seat: 1,
		action: { type: 'edictRecruit', slot: { card: null, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 27,
		seat: 1,
		action: { type: 'edictRecruit', slot: { card: 3, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 28,
		seat: 1,
		action: { type: 'edictRecruit', slot: { card: 4, column: 'recruit' }, glade: 11 }
	},
	{
		ply: 29,
		seat: 1,
		action: {
			type: 'edictMove',
			slot: { card: null, column: 'move' },
			step: { from: 11, to: 6, count: 2 }
		}
	},
	{ ply: 30, seat: 1, action: { type: 'next' } }
];

const STEPS: BWStep[] = [
	{
		id: 'intro',
		kind: 'explain',
		title: 'Welcome to Briarwood',
		body: 'Briarwood is an asymmetric woodland war where every faction plays by its own rules. First to 30 points wins — for this short tutorial we play to 10 points.',
		badge: 'Tutorial goal: 10 pts · full game: 30',
		nextLabel: 'Let’s begin'
	},
	{
		id: 'hud-you',
		kind: 'explain',
		title: 'Your faction mat',
		body: 'On the left is your seat: your score, your cards, your actions, and your faction’s tracks. Every turn flows through three phases: Dawn, Day, and Dusk.',
		target: 'seat:0'
	},
	{
		id: 'hud-rival',
		kind: 'explain',
		title: 'Your rival: Ada (Eyrie)',
		body: 'Ada has already claimed the Eyrie Dynasties in the top-right rail. You can always inspect her score, hand size, and programmed Edict here.',
		target: 'seat:1'
	},
	{
		id: 'pick-marquise',
		kind: 'action',
		title: 'Claim the Marquise',
		body: 'Select the Marquise and confirm. The Marquise controls the woodland with timber, buildings, and steady industry.',
		target: confirmOr('pick:marquise', (d) => d?.draft?.type === 'pick'),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.faction === 'marquise',
			nudge: 'Choose the Marquise and tap Confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 2
	},
	{
		id: 'place-dam',
		kind: 'action',
		title: 'Place your Dam (Keep)',
		body: 'Choose a corner glade for your Dam — tap the top-left Fox glade (Glade 1) and confirm. The Dam stops enemies from placing pieces there and fills the woodland with your warriors.',
		badge: '1 warrior in every glade except opposite corner',
		target: confirmOr('glade:0', (d) => d?.draft?.type === 'placeDam'),
		guard: {
			allowAction: (a) => a.type === 'placeDam' && a.glade === 0,
			nudge: 'Tap Glade 1 (top-left Fox corner) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 3
	},
	{
		id: 'place-mill',
		kind: 'action',
		title: 'Place your starting Mill',
		body: 'Place your first Mill inside Glade 1 (protected by your Dam). At Dawn, every Mill produces 1 Timber.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'works-mill' ? 'glade:0' : 'works:mill'),
			(d) => d?.draft?.type === 'placeWorks' && d.draft.works === 'mill'
		),
		guard: {
			allowAction: (a) => a.type === 'placeWorks' && a.works === 'mill' && a.glade === 0,
			nudge: 'Select Mill and place it in Glade 1.'
		},
		completeWhen: (ctx) => ctx.ply >= 4
	},
	{
		id: 'place-workshop',
		kind: 'action',
		title: 'Place your starting Workshop',
		body: 'Place your Workshop in adjacent Rabbit Glade 2. Workshops match their glade’s suit to craft cards for points.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'works-workshop' ? 'glade:1' : 'works:workshop'),
			(d) => d?.draft?.type === 'placeWorks' && d.draft.works === 'workshop'
		),
		guard: {
			allowAction: (a) => a.type === 'placeWorks' && a.works === 'workshop' && a.glade === 1,
			nudge: 'Select Workshop and place it in Glade 2 (Rabbit).'
		},
		completeWhen: (ctx) => ctx.ply >= 5
	},
	{
		id: 'place-lodge',
		kind: 'action',
		title: 'Place your starting Lodge',
		body: 'Place your Lodge in Mouse Glade 5. Lodges recruit fresh warriors each turn.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'works-lodge' ? 'glade:4' : 'works:lodge'),
			(d) => d?.draft?.type === 'placeWorks' && d.draft.works === 'lodge'
		),
		guard: {
			allowAction: (a) => a.type === 'placeWorks' && a.works === 'lodge' && a.glade === 4,
			nudge: 'Select Lodge and place it in Glade 5 (Mouse).'
		},
		completeWhen: (ctx) => ctx.ply >= 6
	},
	{
		id: 'wait-ada-setup',
		kind: 'observe',
		title: 'Ada sets up the Eyrie',
		body: 'Ada starts in the opposite corner (Glade 12) with 6 warriors and picks her first Lord.',
		target: 'glade:11',
		completeWhen: (ctx) => ctx.ply >= 7
	},
	{
		id: 't1-craft',
		kind: 'action',
		title: 'Turn 1 · Craft at the start of Day',
		body: 'At Dawn your Mill produced 1 Timber automatically. Before spending actions in Day, you can Craft! Tap Long Walk (needs 1 Rabbit Workshop) and confirm for +1 point.',
		badge: 'Crafting is free — does not cost an action',
		target: craftTarget(11),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 11,
			nudge: 'Tap Long Walk in your hand and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 8
	},
	{
		id: 't1-build',
		kind: 'action',
		title: 'Build a second Workshop (+2 pts)',
		body: 'You get 3 Day actions. To Build, you must Rule the glade (most warriors + buildings) and trace a chain of ruled glades to your Timber. Tap Workshop, then Glade 2, and confirm.',
		badge: '1 Timber · uncovers +2 VP',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'build-workshop' ? 'glade:1' : 'act:build-workshop'),
			(d) => d?.draft?.type === 'build' && d.draft.works === 'workshop' && d.draft.glade === 1
		),
		guard: {
			allowAction: (a) => a.type === 'build' && a.works === 'workshop' && a.glade === 1,
			nudge: 'Tap Workshop in your actions, then tap Glade 2, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 9
	},
	{
		id: 't1-recruit',
		kind: 'action',
		title: 'Recruit warriors at your Lodge',
		body: 'Once per turn, Recruit places 1 warrior at every Lodge you have on the board. Tap Recruit and confirm to add a warrior in Glade 5.',
		target: confirmOr('act:recruit', (d) => d?.draft?.type === 'recruit'),
		guard: {
			allowAction: (a) => a.type === 'recruit',
			nudge: 'Tap Recruit in your action bar.'
		},
		completeWhen: (ctx) => ctx.ply >= 10
	},
	{
		id: 't1-march',
		kind: 'action',
		title: 'March warriors forward',
		body: 'Movement requires Ruling either the origin or destination glade. Tap March, tap Glade 8, then tap Fox Glade 6 to reinforce the center, and confirm.',
		badge: '1 March action = up to 2 moves',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'march') return 'prompt-confirm';
			if (ctx.draft?.mode !== 'march') return 'act:march';
			return ctx.draft.from === 7 ? 'glade:5' : 'glade:7';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'march' && a.moves.length === 1 && a.moves[0].from === 7 && a.moves[0].to === 5,
			nudge: 'Tap March, then Glade 8 → Glade 6, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 11
	},
	{
		id: 't1-end',
		kind: 'action',
		title: 'End Day & draw at Dusk',
		body: 'You’ve used all 3 actions. Tap End Day to enter Dusk and draw a fresh card.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap the End Day button.'
		},
		completeWhen: (ctx) => ctx.ply >= 12
	},
	{
		id: 'ada-t1',
		kind: 'observe',
		title: 'Ada’s Turn 1',
		body: 'Watch Ada add a card to her Eyrie Edict, recruit warriors, and march 2 warriors into Mouse Glade 10.',
		target: 'glade:9',
		completeWhen: (ctx) => ctx.ply >= 17
	},
	{
		id: 't2-craft',
		kind: 'action',
		title: 'Turn 2 · Craft Harvest Fair (+3 pts)',
		body: 'Because you built a second Rabbit Workshop in Glade 2, you can now craft Harvest Fair for a huge +3 points! Tap Harvest Fair and confirm.',
		badge: '2 Rabbit Workshops · +3 VP',
		target: craftTarget(12),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 12,
			nudge: 'Tap Harvest Fair in your hand and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 18
	},
	{
		id: 't2-march',
		kind: 'action',
		title: 'March into Ada’s glade',
		body: 'You rule Fox Glade 6 with 2 warriors. Tap March, tap Glade 6 → Glade 10 to bring 2 warriors in (making 3 vs. Ada’s 2), and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'march') return 'prompt-confirm';
			if (ctx.draft?.mode !== 'march') return 'act:march';
			return ctx.draft.from === 5 ? 'glade:9' : 'glade:5';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'march' &&
				a.moves.length === 1 &&
				a.moves[0].from === 5 &&
				a.moves[0].to === 9 &&
				a.moves[0].count === 2,
			nudge: 'Tap March, then Glade 6 → Glade 10 with 2 warriors, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 19
	},
	{
		id: 't2-battle',
		kind: 'action',
		title: 'Battle in Glade 10',
		body: 'Time to fight! In Battle, two dice (0–3) are rolled: the attacker deals the higher roll and the defender deals the lower, each capped by their warriors in the glade. Tap Battle, tap Glade 10, and confirm.',
		badge: 'Attacker gets higher die · capped by warriors',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'battle' ? 'glade:9' : 'act:battle'),
			(d) => d?.draft?.type === 'battle' && d.draft.glade === 9
		),
		guard: {
			allowAction: (a) => a.type === 'battle' && a.glade === 9,
			nudge: 'Tap Battle, then Glade 10, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 20
	},
	{
		id: 't2-battle-resolve',
		kind: 'observe',
		title: 'Clean sweep!',
		body: 'You rolled 3 vs. 0 — clearing both of Ada’s warriors without losing a single cat!',
		target: 'glade:9',
		completeWhen: (ctx) => ctx.ply >= 21
	},
	{
		id: 't2-hawk',
		kind: 'action',
		title: 'Spend a Bird card for an extra action',
		body: 'Bird cards are wild — and the Marquise can spend any Bird card for an extra Day action! Tap Extra action, tap Feather Satchel, and confirm.',
		badge: 'Bird card → +1 Day action',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'hawk' ? handCard(ctx, 3) : 'act:hawk'),
			(d) => d?.draft?.type === 'hawk'
		),
		guard: {
			allowAction: (a) => a.type === 'hawk',
			nudge: 'Tap Extra action, pick Feather Satchel (Bird), and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 22
	},
	{
		id: 't2-overtime',
		kind: 'action',
		title: 'Overtime for extra Timber',
		body: 'To build twice next turn, let’s stock up on Timber. Tap Overtime, tap your Mill in Glade 1, pick Fox Steel, and confirm to place +1 Timber.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'overtime') return 'prompt-confirm';
			if (ctx.draft?.mode !== 'overtime') return 'act:overtime';
			if (ctx.draft?.mill !== 0) return 'glade:0';
			return handCard(ctx, 24);
		},
		guard: {
			allowAction: (a) => a.type === 'overtime' && a.glade === 0,
			nudge: 'Tap Overtime, tap Glade 1, pick Fox Steel, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 23
	},
	{
		id: 't2-recruit',
		kind: 'action',
		title: 'Recruit & end Turn 2',
		body: 'Use your last action to Recruit at your Lodge in Glade 5, then confirm.',
		target: confirmOr('act:recruit', (d) => d?.draft?.type === 'recruit'),
		guard: {
			allowAction: (a) => a.type === 'recruit',
			nudge: 'Tap Recruit in your action bar.'
		},
		completeWhen: (ctx) => ctx.ply >= 24
	},
	{
		id: 't2-end',
		kind: 'action',
		title: 'End Day',
		body: 'Tap End Day to draw your Turn 3 card.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 25
	},
	{
		id: 'ada-t2',
		kind: 'observe',
		title: 'Ada’s Turn 2',
		body: 'Ada recruits more birds and moves into Rabbit Glade 7 — leaving you open to close out the match.',
		target: 'glade:6',
		completeWhen: (ctx) => ctx.ply >= 31
	},
	{
		id: 't3-craft',
		kind: 'action',
		title: 'Final Turn · Craft Trail Boots (+1 pt)',
		body: 'You’re at 6 points with 3 Timber stacked in Glade 1! Follow the Goal Tracker to hit 10 points. First, craft Trail Boots for +1 point.',
		showGoals: true,
		target: craftTarget(41),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 41,
			nudge: 'Tap Trail Boots in your hand and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 32
	},
	{
		id: 't3-mill',
		kind: 'action',
		title: 'Build a second Mill (+1 pt)',
		body: 'Build a Mill in Glade 5 (costs 1 Timber from Glade 1) to uncover +1 point and reach 8 points.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'build-mill' ? 'glade:4' : 'act:build-mill'),
			(d) => d?.draft?.type === 'build' && d.draft.works === 'mill' && d.draft.glade === 4
		),
		guard: {
			allowAction: (a) => a.type === 'build' && a.works === 'mill' && a.glade === 4,
			nudge: 'Tap Mill, then Glade 5, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 33
	},
	{
		id: 't3-workshop-win',
		kind: 'action',
		title: 'Build a third Workshop to win! (+2 pts)',
		body: 'Spend your last 2 Timber to build a 3rd Workshop in Mouse Glade 4 — uncovering +2 points to hit 10 and win!',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'build-workshop' ? 'glade:3' : 'act:build-workshop'),
			(d) => d?.draft?.type === 'build' && d.draft.works === 'workshop' && d.draft.glade === 3
		),
		guard: {
			allowAction: (a) => a.type === 'build' && a.works === 'workshop' && a.glade === 3,
			nudge: 'Tap Workshop, then Glade 4, and confirm.'
		},
		completeWhen: (ctx) => ctx.pub.phase.type === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'Victory for the Marquise! (10 – 0)',
		body: 'You built an unstoppable timber-and-crafting engine and crossed 10 points! Ready to see how a completely different faction plays? Try the Eyrie Dynasties next.',
		nextLabel: 'Finish tutorial'
	}
];

export const marquiseTutorial: TutorialDef<PublicView, PrivateView, Action, BriarwoodDraft> = {
	id: 'briarwood-marquise',
	game: 'briarwood',
	title: 'The Marquise',
	summary:
		'Start here! Learn universal Briarwood rules (Rule, Crafting, Movement, Battle) alongside the Marquise’s timber and building engine.',
	duration: '6 min',
	tag: 'Start here',
	seats: 2,
	humanSeat: 0,
	botNames: ['Ada'],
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
			id: 'craft-boots',
			label: 'Craft Trail Boots',
			progress: (pub, me) => ({
				done: pub.players[me].crafted.length >= 3,
				detail: `${pub.players[me].crafted.length}/3 items`
			})
		},
		{
			id: 'build-mill',
			label: 'Build a 2nd Mill',
			progress: (pub) => ({
				done: (pub.marquise?.built[0] ?? 0) >= 2,
				detail: `${pub.marquise?.built[0] ?? 0}/2`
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
		'How Rule (most warriors + buildings) governs movement and building chains',
		'Crafting items for points at the start of Day using Workshops',
		'Producing Timber with Mills, Recruiting at Lodges, and spending Bird cards for extra actions',
		'How Battle dice work (higher roll to attacker, lower to defender, capped by warriors)'
	]
};
