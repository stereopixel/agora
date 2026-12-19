/**
 * Briarwood Tutorial 4: The Vagabond.
 *
 * Teaches the Vagabond's solo adventurer loop in a 3-player match (You vs. Ada [Marquise] &
 * Bram [Eyrie]): choosing a Character & Forest, managing the Satchel (Exhaust / Refresh),
 * Slinking into Ruins to Explore for items, completing escalating Quests, Aiding factions to
 * climb Standing, Crafting with a Hammer, and Travelling with Boots.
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
		// p0 (Vagabond, 0,1,2): Patched Rucksack (25, Fox), Walking Boots (30, Fox), Smithy (21, Fox)
		// p1 (Marquise, 3,4,5): Long Walk (11), Harvest Fair (12), Rabbit Kettle (18)
		// p2 (Eyrie,    6,7,8): Fox Steel (24, Fox), Fox Kettle (27, Fox), Hidden Pack (19)
		25, 30, 21, 11, 12, 18, 24, 27, 19,
		// Draws: p0 Dusk 1 (9) -> Night Runners (9, Bird), p1 (10) -> 38, p2 (11) -> 14,
		//        p0 Dusk 2 (12) -> Seed Sack (37, 1xMouse Hammer +1VP)
		9, 38, 14, 37, 3, 5, 13, 33, 41
	]
);

// Face-up quests: 72 (Fox: boots+bag), 73 (Fox: torch+hammer), 64 (Rabbit: kettle+boots)
const QUESTS = buildQuestDeck([72, 73, 64, 71]);
const RUINS = buildRuinDeck([97, 99, 96, 98]);
const RANDOMS = [0, 1, 2, ...Array<number>(12).fill(0), 2, 1, 3, 0];

const BOT_MOVES: BotMove<Action>[] = [
	{ ply: 0, seat: 2, action: { type: 'pick', faction: 'eyrie' } },
	{ ply: 1, seat: 1, action: { type: 'pick', faction: 'marquise' } },
	{ ply: 3, seat: 1, action: { type: 'placeDam', glade: 0 } },
	{ ply: 4, seat: 1, action: { type: 'placeWorks', works: 'mill', glade: 0 } },
	{ ply: 5, seat: 1, action: { type: 'placeWorks', works: 'workshop', glade: 1 } },
	{ ply: 6, seat: 1, action: { type: 'placeWorks', works: 'lodge', glade: 4 } },
	{ ply: 7, seat: 2, action: { type: 'lord', lord: 'architect' } },
	// Ada Turn 1: recruit + next.
	{ ply: 15, seat: 1, action: { type: 'recruit', glades: [4] } },
	{ ply: 16, seat: 1, action: { type: 'next' } },
	// Bram Turn 1 (Eyrie): simple Edict turn.
	{
		ply: 17,
		seat: 2,
		action: { type: 'edict', cards: [{ card: 6, face: 24, column: 'recruit' }] }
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
	// Ada Turn 2: recruit + next + discard down to 5 (after receiving 3 Aid cards!).
	{ ply: 28, seat: 1, action: { type: 'recruit', glades: [4] } },
	{ ply: 29, seat: 1, action: { type: 'next' } },
	{
		ply: 30,
		seat: 1,
		action: {
			type: 'discard',
			cards: [
				{ card: 3, face: 11 },
				{ card: 4, face: 12 },
				{ card: 5, face: 18 }
			]
		}
	},
	// Bram Turn 2 (Eyrie): simple Edict turn.
	{
		ply: 31,
		seat: 2,
		action: { type: 'edict', cards: [{ card: 7, face: 27, column: 'recruit' }] }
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
		title: 'The Vagabond',
		body: 'The Vagabond has no warriors, no buildings, and never rules glades! Instead, you wander the woods as a lone adventurer — exhausting items in your Satchel to Explore Ruins, complete Quests, Aid other factions, and Craft gear. First to 10 points wins this tutorial.',
		badge: 'Tutorial goal: 10 pts · full game: 30',
		nextLabel: 'Hit the trail'
	},
	{
		id: 'hud-rivals',
		kind: 'explain',
		title: 'Friends (or foes) in the woods',
		body: 'Ada (Marquise) and Bram (Eyrie) are your neighbours. Giving a faction matching cards via Aid climbs their Relationship track for escalating points — while attacking them turns them Hostile.',
		target: 'seat:1'
	},
	{
		id: 'pick-vagabond',
		kind: 'action',
		title: 'Claim the Vagabond',
		body: 'Select the Vagabond and confirm.',
		target: confirmOr('pick:vagabond', (d) => d?.draft?.type === 'pick'),
		guard: {
			allowAction: (a) => a.type === 'pick' && a.faction === 'vagabond',
			nudge: 'Choose the Vagabond and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 3
	},
	{
		id: 'wait-setup',
		kind: 'observe',
		title: 'Ada & Bram set up',
		body: 'Ada and Bram take their corners while four ancient Ruins sit hidden in the central glades.',
		target: 'glade:5',
		completeWhen: (ctx) => ctx.ply >= 8
	},
	{
		id: 'pick-character',
		kind: 'action',
		title: 'Choose your Character: Mender',
		body: 'Each Vagabond character starts with different items and a special power. Choose Mender (starts with Boots, Torch, Bag, and a Hammer for crafting!) and confirm.',
		badge: 'Mender starts with Boots, Torch, Bag & Hammer',
		target: confirmOr('char:mender', (d) => d?.draft?.type === 'character'),
		guard: {
			allowAction: (a) => a.type === 'character' && a.character === 'mender',
			nudge: 'Pick Mender and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 9
	},
	{
		id: 'place-forest',
		kind: 'action',
		title: 'Start in the central Forest',
		body: 'The Vagabond begins inside any Forest (and can Slink back into a Forest later to repair damaged items!). Tap the central Forest touching all four Ruins and confirm.',
		target: confirmOr('forest:2', (d) => d?.draft?.type === 'placeVagabond'),
		guard: {
			allowAction: (a) => a.type === 'placeVagabond' && a.forest === 2,
			nudge: 'Tap the central Forest (Forest 3) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 10
	},
	{
		id: 'satchel-intro',
		kind: 'explain',
		title: 'Your Satchel',
		body: 'Every Day action exhausts a ready item (turning it face-down). At Dawn you refresh 3 exhausted items (+2 per Kettle). Let’s put your gear to work!',
		target: 'satchel'
	},
	{
		id: 't1-slink',
		kind: 'action',
		title: 'Turn 1 · Slink into Fox Glade 6',
		body: 'Each Dawn you get one free Slink to an adjacent glade or forest (no Boots needed!). Tap Fox Glade 6 (which has a Ruin AND Ada’s cat) and confirm.',
		badge: 'Slink: 1 free move every Dawn',
		target: confirmOr('glade:5', (d) => d?.draft?.type === 'slink'),
		guard: {
			allowAction: (a) => a.type === 'slink' && 'glade' in a.to && a.to.glade === 5,
			nudge: 'Tap Glade 6 (Fox Ruin) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 11
	},
	{
		id: 't1-explore',
		kind: 'action',
		title: 'Explore the Ruin (+1 pt + item)',
		body: 'Tap Explore in your action bar and confirm — exhausting your Torch to score +1 point and loot a fresh Sword from the Ruin!',
		badge: 'Explore: exhaust Torch → +1 VP + Ruin item',
		target: confirmOr('act:explore', (d) => d?.draft?.type === 'explore'),
		guard: {
			allowAction: (a) => a.type === 'explore',
			nudge: 'Tap Explore in your action bar.'
		},
		completeWhen: (ctx) => ctx.ply >= 12
	},
	{
		id: 't1-quest',
		kind: 'action',
		title: 'Complete a Fox Quest (+1 pt)',
		body: 'Quests match your current glade’s suit and exhaust two listed items. Tap Quest, choose Haul Supplies (exhausts Boots + Bag) for points, and confirm for +1 point (2 total)!',
		badge: '1st Quest of a suit = +1 VP · 2nd = +2 VP · 3rd = +3 VP',
		target: confirmOr('act:quest', (d) => d?.draft?.type === 'quest'),
		guard: {
			allowAction: (a) => a.type === 'quest' && a.card === 54 && !a.draw,
			nudge: 'Tap Quest, pick Haul Supplies for points, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 13
	},
	{
		id: 't1-aid',
		kind: 'action',
		title: 'Aid Ada in Glade 6 (+1 pt)',
		body: 'Aid exhausts ANY ready item and gives a matching-suit card to a player in your glade! Tap Aid, pick Patched Rucksack (Fox) using your Hammer, and confirm — moving Ada to Friendly 1 for +1 point (3 total)!',
		badge: '1st Aid → Friendly 1 (+1 VP)',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'aid' ? handCard(ctx, 25) : 'act:aid'),
			(d) => d?.draft?.type === 'aid'
		),
		guard: {
			allowAction: (a) => a.type === 'aid' && a.target === 1 && a.card === 0 && a.item === 3,
			nudge: 'Tap Aid, pick Patched Rucksack (exhausting Hammer), and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 14
	},
	{
		id: 't1-end',
		kind: 'action',
		title: 'End Day & draw at Dusk',
		body: 'Tap End Day to draw a card at Dusk.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 15
	},
	{
		id: 'bots-t1',
		kind: 'observe',
		title: 'Ada & Bram take Turn 1',
		body: 'Watch Ada and Bram take their turns while you prepare to refresh your Satchel.',
		target: 'seat:1',
		completeWhen: (ctx) => ctx.ply >= 22
	},
	{
		id: 't2-refresh',
		kind: 'action',
		title: 'Turn 2 · Refresh 3 items at Dawn',
		body: 'You have 4 exhausted items, and Dawn refreshes 3 of them! Tap Torch, Hammer, and Boots in your Satchel, then confirm.',
		badge: 'Dawn Refresh: 3 items (+2 per Kettle)',
		target: (ctx: BWCtx) => {
			const picks = ctx.draft?.itemPicks ?? [];
			if (picks.length === 3) return 'prompt-confirm';
			for (const idx of [1, 3, 0]) {
				if (!picks.includes(idx)) return `item:${idx}`;
			}
			return 'satchel';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'refresh' && a.items.length === 3 && [0, 1, 3].every((i) => a.items.includes(i)),
			nudge: 'Select Boots, Torch, and Hammer to refresh, then confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 23
	},
	{
		id: 't2-skip-slink',
		kind: 'action',
		title: 'Stay in Fox Glade 6',
		body: 'We have a second Fox Quest AND two more Fox cards to Aid Ada right here! Tap Skip Slink to stay in Glade 6.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap Skip Slink to stay in Glade 6.'
		},
		completeWhen: (ctx) => ctx.ply >= 24
	},
	{
		id: 't2-quest',
		kind: 'action',
		title: 'Complete a 2nd Fox Quest (+2 pts!)',
		body: 'Completing a second Quest of the same suit scores +2 points! Tap Quest, choose Mend a Barn (Torch + Hammer) for points, and confirm (5 total)!',
		badge: '2nd Fox Quest = +2 VP',
		target: confirmOr('act:quest', (d) => d?.draft?.type === 'quest'),
		guard: {
			allowAction: (a) => a.type === 'quest' && a.card === 55 && !a.draw,
			nudge: 'Tap Quest, pick Mend a Barn for points, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 25
	},
	{
		id: 't2-aid-1',
		kind: 'action',
		title: 'Aid Ada twice for Friendly 2 (1 of 2)',
		body: 'Climbing from Friendly 1 to Friendly 2 requires 2 Aids in the same turn! Tap Aid, give Walking Boots (Fox) using your Boots, and confirm.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'aid' ? handCard(ctx, 30) : 'act:aid'),
			(d) => d?.draft?.type === 'aid'
		),
		guard: {
			allowAction: (a) => a.type === 'aid' && a.target === 1 && a.card === 1,
			nudge: 'Tap Aid, give Walking Boots to Ada, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 26
	},
	{
		id: 't2-aid-2',
		kind: 'action',
		title: 'Aid Ada again (+2 pts!)',
		body: 'Now give Smithy (Fox) using your Sword to complete the 2nd Aid — raising Ada to Friendly 2 for +2 points (7 total)!',
		badge: '2 Aids in one turn → Friendly 2 (+2 VP)',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'aid' ? handCard(ctx, 21) : 'act:aid'),
			(d) => d?.draft?.type === 'aid'
		),
		guard: {
			allowAction: (a) => a.type === 'aid' && a.target === 1 && a.card === 2,
			nudge: 'Tap Aid, give Smithy to Ada, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 27
	},
	{
		id: 't2-end',
		kind: 'action',
		title: 'End Day',
		body: 'Tap End Day to draw your final card.',
		target: 'prompt-next',
		guard: {
			allowAction: (a) => a.type === 'next',
			nudge: 'Tap End Day.'
		},
		completeWhen: (ctx) => ctx.ply >= 28
	},
	{
		id: 'bots-t2',
		kind: 'observe',
		title: 'Ada & Bram take Turn 2',
		body: 'Notice Ada even had to discard down to 5 cards after all your generous Aids!',
		target: 'seat:2',
		completeWhen: (ctx) => ctx.ply >= 37
	},
	{
		id: 't3-refresh',
		kind: 'action',
		title: 'Final Turn · Refresh Torch, Hammer & Boots',
		body: 'Follow the Goal Tracker to reach 10 points! Refresh Boots, Torch, and Hammer and confirm.',
		showGoals: true,
		target: (ctx: BWCtx) => {
			const picks = ctx.draft?.itemPicks ?? [];
			if (picks.length === 3) return 'prompt-confirm';
			for (const idx of [0, 1, 3]) {
				if (!picks.includes(idx)) return `item:${idx}`;
			}
			return 'satchel';
		},
		guard: {
			allowAction: (a) =>
				a.type === 'refresh' && a.items.length === 3 && [0, 1, 3].every((i) => a.items.includes(i)),
			nudge: 'Refresh Boots, Torch, and Hammer, then confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 38
	},
	{
		id: 't3-slink',
		kind: 'action',
		title: 'Slink to Mouse Ruin Glade 3',
		body: 'Use your free Dawn Slink to step into Mouse Glade 3 (another unexplored Ruin!) and confirm.',
		target: confirmOr('glade:2', (d) => d?.draft?.type === 'slink'),
		guard: {
			allowAction: (a) => a.type === 'slink' && 'glade' in a.to && a.to.glade === 2,
			nudge: 'Tap Glade 3 (Mouse Ruin) and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 39
	},
	{
		id: 't3-explore',
		kind: 'action',
		title: 'Explore Glade 3 Ruin (+1 pt)',
		body: 'Tap Explore and confirm to loot a second Ruin for +1 point (8 total) and a fresh item!',
		target: confirmOr('act:explore', (d) => d?.draft?.type === 'explore'),
		guard: {
			allowAction: (a) => a.type === 'explore',
			nudge: 'Tap Explore in your action bar.'
		},
		completeWhen: (ctx) => ctx.ply >= 40
	},
	{
		id: 't3-craft',
		kind: 'action',
		title: 'Craft Seed Sack with your Hammer (+1 pt)',
		body: 'A Vagabond’s Hammer crafts in the suit of their current glade! In Mouse Glade 3, tap Seed Sack (1 Mouse cost) and confirm for +1 point (9 total) + a bigger Satchel!',
		badge: 'Hammer crafts in your current glade’s suit',
		target: craftTarget(37),
		guard: {
			allowAction: (a) => a.type === 'craft' && a.face === 37,
			nudge: 'Tap Seed Sack in your hand and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 41
	},
	{
		id: 't3-travel',
		kind: 'action',
		title: 'Travel to Glade 12 with Boots',
		body: 'During Day, exhaust Boots to Move to an adjacent glade! Tap Move, tap Fox Glade 12 (where Bram’s Eyrie stands), and confirm.',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'travel' ? 'glade:11' : 'act:travel'),
			(d) => d?.draft?.type === 'travel' && d.draft.to === 11
		),
		guard: {
			allowAction: (a) => a.type === 'travel' && a.to === 11,
			nudge: 'Tap Move, then Glade 12, and confirm.'
		},
		completeWhen: (ctx) => ctx.ply >= 42
	},
	{
		id: 't3-aid-win',
		kind: 'action',
		title: 'Aid Bram to win! (+1 pt)',
		body: 'Tap Aid, give Night Runners (wild Bird card) to Bram using your newly looted item, and confirm — moving Bram to Friendly 1 for your 10th point and victory!',
		target: confirmOr(
			(ctx) => (ctx.draft?.mode === 'aid' ? handCard(ctx, 9) : 'act:aid'),
			(d) => d?.draft?.type === 'aid'
		),
		guard: {
			allowAction: (a) => a.type === 'aid' && a.target === 2 && a.card === 9,
			nudge: 'Tap Aid, give Night Runners to Bram, and confirm.'
		},
		completeWhen: (ctx) => ctx.pub.phase.type === 'over'
	},
	{
		id: 'outro',
		kind: 'explain',
		title: 'Legend of the Woods! (10 – 0 – 0)',
		body: 'You mastered the Vagabond’s Satchel — exploring Ruins, completing Quests, crafting with your Hammer, and winning friends across the woodland. You’ve now learned all four base Briarwood factions!',
		nextLabel: 'Finish tutorial'
	}
];

export const vagabondTutorial: TutorialDef<PublicView, PrivateView, Action, BriarwoodDraft> = {
	id: 'briarwood-vagabond',
	game: 'briarwood',
	title: 'The Vagabond',
	summary:
		'Wander the woods solo: manage your Satchel of items, Explore Ruins, complete escalating Quests, Craft with your Hammer, and Aid factions to win.',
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
		shuffles: [DECK, QUESTS, RUINS],
		randoms: RANDOMS
	},
	botMoves: BOT_MOVES,
	steps: STEPS,
	goals: [
		{
			id: 'explore-2',
			label: 'Explore 2 Ruins',
			progress: (pub) => {
				const count = pub.vagabond?.items.filter((x) => x.ruin).length ?? 0;
				return { done: count >= 2, detail: `${count}/2` };
			}
		},
		{
			id: 'craft-sack',
			label: 'Craft Seed Sack',
			progress: (pub) => {
				const bags = pub.vagabond?.items.filter((x) => x.item === 'bag' && !x.ruin).length ?? 0;
				return { done: bags >= 2, detail: bags >= 2 ? 'Done' : 'Pending' };
			}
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
		'Exhausting Satchel items for Day actions and Refreshing 3+ items each Dawn',
		'Using your free Dawn Slink vs. exhausting Boots to Travel during Day',
		'Exploring Ruins for points & gear and completing escalating suit Quests',
		'Aiding factions to raise Standing and Crafting in your current glade with a Hammer'
	]
};
