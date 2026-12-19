/**
 * Briarwood Tutorial 2: Eyrie Dynasties.
 *
 * Teaches the Eyrie's programmed Edict loop: choosing a Lord & Stewards, adding 1–2 cards
 * to Edict columns each Dawn (with Bird wildcards), crafting with Eyries, resolving Recruit →
 * Move → Battle → Build strictly left-to-right (avoiding Disgrace/Turmoil), and scoring at Dusk.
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
		// Seat 0 (Eyrie) hand (0,1,2): Night Runners (9, Bird), Night Bow (5, Bird craft 1xFox +1VP), Mouse Kettle (38, 1xMouse +2VP)
		// Seat 1 (Marquise) hand (3,4,5): Hidden Pack (19), Patched Rucksack (25), Seed Sack (37)
		9,
		5, 38, 19, 25, 37,
		// Draws: p0 Dusk 1 (6) -> Mouse Bow (33, Mouse), p1 Dusk 1 (7) -> Walking Boots (30),
		//        p0 Dusk 2 (8,9 — draw bonus at 3 Eyries!) -> Long Walk (11, 1xRabbit +1VP), Rabbit Kettle (18, Rabbit)
		33, 30, 11, 18, 24, 21
	]
);

const RANDOMS = [0, 1, ...Array<number>(12).fill(0), 3, 0, 3, 0, 2, 0];

const BOT_MOVES: BotMove<Action>[] = [
	{ ply: 0, seat: 1, action: { type: 'pick', faction: 'marquise' } },
	{ ply: 2, seat: 1, action: { type: 'placeDam', glade: 0 } },
	{ ply: 3, seat: 1, action: { type: 'placeWorks', works: 'mill', glade: 0 } },
	{ ply: 4, seat: 1, action: { type: 'placeWorks', works: 'workshop', glade: 1 } },
	{ ply: 5, seat: 1, action: { type: 'placeWorks', works: 'lodge', glade: 4 } },
	// Ada Turn 1 (Marquise): recruit + end day.
	{ ply: 13, seat: 1, action: { type: 'recruit', glades: [4] } },
	{ ply: 14, seat: 1, action: { type: 'next' } },
	// Battle reactions in g9 during Eyrie Turn 2: decline ambush + decline mend.
	{ ply: 20, seat: 1, action: { type: 'decline' } },
	{ ply: 21, seat: 1, action: { type: 'decline' } },
	// Ada Turn 2 (Marquise): recruit + end day.
	{ ply: 24, seat: 1, action: { type: 'recruit', glades: [4] } },
	{ ply: 25, seat: 1, action: { type: 'next' } },
	// Battle reactions in g2 during Eyrie Turn 3: decline ambush + decline mend.
	{ ply: 32, seat: 1, action: { type: 'decline' } },
	{ ply: 33, seat: 1, action: { type: 'decline' } }
];

const STEPS: BWStep[] = [
	{
		id: 'intro',
		kind: 'explain',
		title: 'The Eyrie Dynasties',
		body: 'The Eyrie are programmed conquerors. Every Dawn you add cards to your Edict, and every Day you must carry out every card in it from left to right — or fall into Disgrace (Turmoil). First to 10 points wins this tutorial.',
		badge: 'Tutorial goal: 10 pts · full game: 30',
		nextLabel: 'Let’s fly'
	},
	{
		id: 'hud-you',
		kind: 'explain',
		title: 'Your mat & Edict',
		body: 'Your left column holds your score, hand, actions, and your four-column Edict (Recruit, Move, Battle, Build). Ada (Marquise) sits on the right.',
		target: 'seat:0'
	},
	{
		id: 'pick-eyrie',
		kind: 'action',
		title: 'Claim the Eyrie',
		body: 'Select the Eyrie and confirm. Ada will place her Marquise Dam in the top-left corner, and your first Eyrie will start in the opposite bottom-right corner.',
		target: confirmOr('pick:eyrie', (d) => d?.draft?.type === 'pick'),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.faction === 'eyrie',
			nudge: 'Choose the Eyrie and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 2
	},
	{
		id: 'wait-ada-setup',
		kind: 'observe',
		title: 'Ada sets up the Marquise',
		body: 'Ada places her Dam and starting buildings. Your starting Eyrie and 6 warriors automatically arrive in Fox Glade 12.',
		target: 'glade:11',
		completeWhen: (ctx) => ctx.ply >= 6
	},
	{
		id: 'pick-lord',
		kind: 'action',
		title: 'Choose your Lord: Architect',
		body: 'Each Lord starts with two permanent Stewards (wild Bird icons) in two Edict columns plus a special power. Choose Architect (Stewards in Recruit & Move, and builds even on ties) and confirm.',
		badge: 'Architect: Stewards in Recruit & Move',
		target: confirmOr('lord:architect', (d) => d?.draft?.type === 'lord'),
		guard: {
			allowAction: (a) => a.type === 'lord' && a.lord === 'architect',
			nudge: 'Pick the Architect and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 7
	},
	{
		id: 't1-edict',
		kind: 'action',
		title: 'Turn 1 · Program your Edict',
		body: 'At Dawn you must add 1 or 2 cards from your hand to the Edict. Tap Night Runners (a Bird wildcard — works in ANY glade suit!), assign it to Build, and confirm.',
		badge: 'Bird cards are wild in the Edict',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.edictPlan.some((e) => e.face === 9 && e.column === 'build'))
				return 'prompt-confirm';
			if (ctx.draft?.edictCard?.face === 9) return 'edict-col:build';
			return handCard(ctx, 9);
		},
		guard: {
			allowAction: (a) =>
				a.type === 'edict' &&
				a.cards.length === 1 &&
				a.cards[0].face === 9 &&
				a.cards[0].column === 'build',
			nudge: 'Tap Night Runners, choose Build, and tap Add to the Edict.'
		},
		completeWhen: (ctx) => ctx.ply >= 8
	},
	{
		id: 't1-craft',
		kind: 'action',
		title: 'Craft with your Eyrie (+1 pt)',
		body: 'Before resolving the Edict in Day, you can Craft using your Eyries on the board! Tap Night Bow (needs 1 Fox Eyrie — you have Glade 12) and confirm for +1 point.',
		target: craftTarget(5),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 5,
			nudge: 'Tap Night Bow in your hand and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 9
	},
	{
		id: 't1-recruit',
		kind: 'action',
		title: 'Resolve Recruit (Column 1)',
		body: 'Now execute the Edict left-to-right! Your Recruit Steward adds 1 warrior at any Eyrie. Tap Glade 12 and confirm.',
		target: confirmOr('glade:11', (d) => d?.draft?.type === 'edictRecruit'),
		guard: {
			allowAction: (a) => a.type === 'edictRecruit' && a.glade === 11,
			nudge: 'Tap Glade 12 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 10
	},
	{
		id: 't1-move',
		kind: 'action',
		title: 'Resolve Move (Column 2)',
		body: 'Your Move Steward moves warriors out of any glade you rule. Tap Glade 12 → Mouse Glade 10, set 3 warriors (or move 3), and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'edictMove') return 'prompt-confirm';
			return ctx.draft?.from === 11 ? 'glade:9' : 'glade:11';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'edictMove' && a.step.from === 11 && a.step.to === 9 && a.step.count >= 2,
			nudge: 'Move warriors from Glade 12 into Glade 10 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 11
	},
	{
		id: 't1-build',
		kind: 'action',
		title: 'Resolve Build (Column 4)',
		body: 'With no Battle cards yet, Day skips straight to Build! Because you rule Glade 10 (no Eyrie there yet), your Bird card lets you build your 2nd Eyrie in Glade 10. Tap Glade 10 and confirm.',
		badge: 'If you ever can’t fulfil an Edict card → Disgrace!',
		target: confirmOr('glade:9', (d) => d?.draft?.type === 'edictBuild'),
		guard: {
			allowAction: (a) => a.type === 'edictBuild' && a.glade === 9,
			nudge: 'Tap Glade 10 and confirm to build your 2nd Eyrie.'
		},
		completeWhen: (ctx) => ctx.ply >= 12
	},
	{
		id: 't1-end',
		kind: 'action',
		title: 'Score at Dusk (+1 pt)',
		body: 'The Eyrie score every Dusk based on Eyries on the board! With 2 Eyries, tap End Day to score +1 point (2 total) and draw a card.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 13
	},
	{
		id: 'ada-t1',
		kind: 'observe',
		title: 'Ada’s Turn 1',
		body: 'Ada recruits at her Lodge and passes the turn back to you.',
		target: 'seat:1',
		completeWhen: (ctx) => ctx.ply >= 15
	},
	{
		id: 't2-edict',
		kind: 'action',
		title: 'Turn 2 · Add Battle to the Edict',
		body: 'You have an enemy cat sitting in Mouse Glade 10! Add Mouse Bow (Mouse) to your Battle column and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.edictPlan.some((e) => e.face === 33 && e.column === 'battle'))
				return 'prompt-confirm';
			if (ctx.draft?.edictCard?.face === 33) return 'edict-col:battle';
			return handCard(ctx, 33);
		},
		guard: {
			allowAction: (a) =>
				a.type === 'edict' &&
				a.cards.length === 1 &&
				a.cards[0].face === 33 &&
				a.cards[0].column === 'battle',
			nudge: 'Tap Mouse Bow, assign it to Battle, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 16
	},
	{
		id: 't2-craft',
		kind: 'action',
		title: 'Craft Mouse Kettle (+2 pts)',
		body: 'Your new Eyrie in Glade 10 is Mouse-suited — letting you craft Mouse Kettle for +2 points (4 total)! Tap Mouse Kettle and confirm.',
		target: craftTarget(38),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 38,
			nudge: 'Tap Mouse Kettle and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 17
	},
	{
		id: 't2-recruit',
		kind: 'action',
		title: 'Recruit in Glade 12',
		body: 'Carry out Recruit: tap Glade 12 and confirm.',
		target: confirmOr('glade:11', (d) => d?.draft?.type === 'edictRecruit'),
		guard: {
			allowAction: (a) => a.type === 'edictRecruit' && a.glade === 11,
			nudge: 'Tap Glade 12 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 18
	},
	{
		id: 't2-move',
		kind: 'action',
		title: 'Move to Rabbit Glade 7',
		body: 'Expand into Rabbit Glade 7 so you can build your 3rd Eyrie there! Tap Glade 12 → Glade 7 and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'edictMove') return 'prompt-confirm';
			return ctx.draft?.from === 11 ? 'glade:6' : 'glade:11';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'edictMove' && a.step.from === 11 && a.step.to === 6 && a.step.count >= 2,
			nudge: 'Move warriors from Glade 12 into Glade 7 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 19
	},
	{
		id: 't2-battle',
		kind: 'action',
		title: 'Resolve Battle in Glade 10',
		body: 'Your Mouse Battle card must fight in a Mouse glade. Tap Glade 10 and confirm to clear Ada’s warrior.',
		target: confirmOr('glade:9', (d) => d?.draft?.type === 'edictBattle'),
		guard: {
			allowAction: (a) => a.type === 'edictBattle' && a.glade === 9,
			nudge: 'Tap Glade 10 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 20
	},
	{
		id: 't2-battle-resolve',
		kind: 'observe',
		title: 'Glade 10 cleared!',
		body: 'Your 3–0 roll removes Ada’s cat.',
		target: 'glade:9',
		completeWhen: (ctx) => ctx.ply >= 22
	},
	{
		id: 't2-build',
		kind: 'action',
		title: 'Build your 3rd Eyrie in Glade 7',
		body: 'Tap Rabbit Glade 7 and confirm to build your 3rd Eyrie — unlocking +2 points per Dusk AND a bonus card draw!',
		badge: '3 Eyries = +2 VP/Dusk + extra card draw',
		target: confirmOr('glade:6', (d) => d?.draft?.type === 'edictBuild'),
		guard: {
			allowAction: (a) => a.type === 'edictBuild' && a.glade === 6,
			nudge: 'Tap Glade 7 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 23
	},
	{
		id: 't2-end',
		kind: 'action',
		title: 'Score at Dusk (+2 pts)',
		body: 'Tap End Day to score +2 points (6 total) and draw 2 cards.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 24
	},
	{
		id: 'ada-t2',
		kind: 'observe',
		title: 'Ada’s Turn 2',
		body: 'Ada recruits again while your Eyrie empire prepares its winning Dusk.',
		target: 'seat:1',
		completeWhen: (ctx) => ctx.ply >= 26
	},
	{
		id: 't3-edict',
		kind: 'action',
		title: 'Final Turn · Add Rabbit to Move',
		body: 'Follow the Goal Tracker to hit 10 points! Add Rabbit Kettle to Move so you can march out of Rabbit Glade 7 into Mouse Glade 3 (where Ada has a cat for your Mouse Battle!).',
		showGoals: true,
		target: (ctx: BWCtx) => {
			if (ctx.draft?.edictPlan.some((e) => e.face === 18 && e.column === 'move'))
				return 'prompt-confirm';
			if (ctx.draft?.edictCard?.face === 18) return 'edict-col:move';
			return handCard(ctx, 18);
		},
		guard: {
			allowAction: (a) =>
				a.type === 'edict' &&
				a.cards.length === 1 &&
				a.cards[0].face === 18 &&
				a.cards[0].column === 'move',
			nudge: 'Tap Rabbit Kettle, assign it to Move, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 27
	},
	{
		id: 't3-craft',
		kind: 'action',
		title: 'Craft Long Walk (+1 pt)',
		body: 'Your Rabbit Eyrie in Glade 7 crafts Long Walk for +1 point (7 total)! Tap Long Walk and confirm.',
		target: craftTarget(11),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 11,
			nudge: 'Tap Long Walk and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 28
	},
	{
		id: 't3-recruit',
		kind: 'action',
		title: 'Recruit in Glade 12',
		body: 'Tap Glade 12 and confirm.',
		target: confirmOr('glade:11', (d) => d?.draft?.type === 'edictRecruit'),
		guard: {
			allowAction: (a) => a.type === 'edictRecruit' && a.glade === 11,
			nudge: 'Tap Glade 12 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 29
	},
	{
		id: 't3-move-1',
		kind: 'action',
		title: 'Move 1 of 2 (Steward)',
		body: 'Your Move column now has two slots. First, move warriors from Glade 10 → Fox Glade 6 and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'edictMove') return 'prompt-confirm';
			return ctx.draft?.from === 9 ? 'glade:5' : 'glade:9';
		},
		guard: {
			allowAction: (a) => a.type === 'edictMove' && a.step.from === 9 && a.step.to === 5,
			nudge: 'Move from Glade 10 into Glade 6 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 30
	},
	{
		id: 't3-move-2',
		kind: 'action',
		title: 'Move 2 of 2 (Rabbit)',
		body: 'Now use your Rabbit Move card to march from Rabbit Glade 7 → Mouse Glade 3 (where Ada has 1 cat) and confirm.',
		target: (ctx: BWCtx) => {
			if (ctx.draft?.draft?.type === 'edictMove') return 'prompt-confirm';
			return ctx.draft?.from === 6 ? 'glade:2' : 'glade:6';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'edictMove' && a.step.from === 6 && a.step.to === 2 && a.step.count >= 2,
			nudge: 'Move warriors from Glade 7 into Glade 3 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 31
	},
	{
		id: 't3-battle',
		kind: 'action',
		title: 'Battle in Mouse Glade 3',
		body: 'Satisfy your Mouse Battle card by attacking Ada in Mouse Glade 3! Tap Glade 3 and confirm.',
		target: confirmOr('glade:2', (d) => d?.draft?.type === 'edictBattle'),
		guard: {
			allowAction: (a) => a.type === 'edictBattle' && a.glade === 2,
			nudge: 'Tap Glade 3 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 32
	},
	{
		id: 't3-battle-resolve',
		kind: 'observe',
		title: 'Glade 3 is yours!',
		body: 'Another clean sweep clears the way for your 4th Eyrie.',
		target: 'glade:2',
		completeWhen: (ctx) => ctx.ply >= 34
	},
	{
		id: 't3-build',
		kind: 'action',
		title: 'Build your 4th Eyrie in Glade 3',
		body: 'Tap Glade 3 and confirm to place your 4th Eyrie — worth +3 points at Dusk!',
		target: confirmOr('glade:2', (d) => d?.draft?.type === 'edictBuild'),
		guard: {
			allowAction: (a) => a.type === 'edictBuild' && a.glade === 2,
			nudge: 'Tap Glade 3 and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 35
	},
	{
		id: 't3-win',
		kind: 'action',
		title: 'Score Dusk to win! (+3 pts)',
		body: 'Tap End Day — 4 Eyries score +3 points, taking you from 7 to 10 for victory!',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day to score Dusk and win.'
		},
		completeWhen: (ctx) => ctx.pub.phase.type === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'The Eyrie triumph! (10 – 0)',
		body: 'You programmed a growing Edict without ever falling into Disgrace, crafted with your Eyries, and snowballed Dusk scoring to 10 points. Up next: the Woodland Alliance!',
		nextLabel: 'Finish tutorial'
	}
];

export const eyrieTutorial: TutorialDef<PublicView, PrivateView, Action, BriarwoodDraft> = {
	id: 'briarwood-eyrie',
	game: 'briarwood',
	title: 'Eyrie Dynasties',
	summary:
		'Choose a Lord, program your four-column Edict with Bird wildcards, carry out actions left-to-right without Disgrace, and snowball Dusk points.',
	duration: '5 min',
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
			label: 'Craft Long Walk',
			progress: (pub, me) => ({
				done: pub.players[me].crafted.length >= 3,
				detail: `${pub.players[me].crafted.length}/3 items`
			})
		},
		{
			id: 'four-eyries',
			label: 'Have 4 Eyries on the board',
			progress: (pub) => ({
				done: (pub.eyrie?.eyries ?? 0) >= 4,
				detail: `${pub.eyrie?.eyries ?? 0}/4`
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
		'Choosing a Lord for its starting Stewards and special rule',
		'Adding 1–2 cards to the Edict each Dawn (with Bird cards acting as wild suits)',
		'Executing Recruit → Move → Battle → Build strictly left-to-right to avoid Disgrace',
		'Growing your Eyrie track for escalating Dusk points and bonus card draws'
	]
};
