/**
 * Marchwall interactive tutorial: a curated 14-tile, 2-player scripted match (You vs. Ada,
 * Farmers on) that walks a brand-new player from their first tile all the way through
 * real final scoring and victory.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/marchwall.js';
import type { TutorialDef } from '../types.js';

export interface MarchwallDraft {
	move: 'place' | 'deploy' | null;
	space: { x: number; y: number; rot: number } | null;
	turned: number;
	chosen: string | null;
}

/** Predetermined 14-tile draw order (CardIds matching `crates/games/marchwall/src/tiles.rs`). */
const SCRIPTED_TILES = [
	14, // Ply 0 (You): village-three
	4, // Ply 1 (Ada): town-corner
	15, // Ply 2 (You): village-three
	9, // Ply 3 (Ada): town-cap
	27, // Ply 4 (You): town-corner-banner
	43, // Ply 5 (Ada): road-bend
	31, // Ply 6 (You): priory
	32, // Ply 7 (Ada): priory
	10, // Ply 8 (You): town-cap
	35, // Ply 9 (Ada): road-straight
	18, // Ply 10 (You): town-cap-bend-west
	12, // Ply 11 (Ada): town-cap
	13, // Ply 12 (You): town-cap
	33 // Ply 13 (Ada): priory (last tile -> R9.1/R10 final scoring)
];

function matchesPlay(
	a: Action,
	x: number,
	y: number,
	rot: number,
	deploy: Action['deploy']
): boolean {
	if (a.kind !== 'play' || a.x !== x || a.y !== y || a.rot !== rot) return false;
	return JSON.stringify(a.deploy) === JSON.stringify(deploy);
}

export const marchwallTutorial: TutorialDef<PublicView, PrivateView, Action, MarchwallDraft> = {
	id: 'marchwall-basics',
	game: 'marchwall',
	title: 'Learn Marchwall',
	summary: 'Play a short guided match covering tiles, followers, scoring, priories and farmers.',
	duration: '5 min',
	seats: 2,
	humanSeat: 0,
	botNames: ['Ada'],
	config: { farmers: true, pileSize: SCRIPTED_TILES.length },
	script: { shuffles: [SCRIPTED_TILES] },
	botMoves: [
		{ ply: 1, seat: 1, action: { kind: 'play', x: 0, y: -1, rot: 2, deploy: { town: 0 } } },
		{ ply: 3, seat: 1, action: { kind: 'play', x: 1, y: -1, rot: 1, deploy: null } },
		{ ply: 5, seat: 1, action: { kind: 'play', x: 1, y: 1, rot: 3, deploy: { road: 0 } } },
		{ ply: 7, seat: 1, action: { kind: 'play', x: 0, y: -2, rot: 0, deploy: null } },
		{ ply: 9, seat: 1, action: { kind: 'play', x: 2, y: 0, rot: 0, deploy: null } },
		{ ply: 11, seat: 1, action: { kind: 'play', x: 2, y: -1, rot: 2, deploy: null } },
		{ ply: 13, seat: 1, action: { kind: 'play', x: 1, y: -3, rot: 0, deploy: null } }
	],
	goals: [
		{
			id: 'close-town',
			label: 'Complete your banner town',
			progress: (pub, me) => ({
				done: pub.events.some(
					(e) => e.kind === 'scored' && e.feature === 'town' && !e.last && e.seats.includes(me)
				)
			})
		},
		{
			id: 'reach-15',
			label: 'Reach 15 points before final scoring',
			progress: (pub, me) => {
				const score = pub.scores[me] ?? 0;
				return { done: score >= 15, detail: `${Math.min(score, 15)}/15` };
			}
		},
		{
			id: 'win-match',
			label: 'Finish ahead of Ada',
			progress: (pub, me) => {
				const myScore = pub.scores[me] ?? 0;
				const rival = pub.scores[1] ?? 0;
				const won = pub.phase === 'finished' && myScore > rival;
				return {
					done: won,
					detail: `${myScore} – ${rival}`
				};
			}
		}
	],
	steps: [
		// ---- Intro ----
		{
			id: 'welcome',
			kind: 'explain',
			title: 'Welcome to Marchwall',
			body: 'Build a shared countryside one tile at a time and send your 7 followers to claim roads, towns, priories and fields. Whoever has the most points when the draw pile runs out wins.',
			nextLabel: "Let's play"
		},
		{
			id: 'your-panel',
			kind: 'explain',
			title: 'Your score & followers',
			body: 'This is your player area: it shows your current score and how many of your 7 followers are still at home ready to deploy. You can tap it anytime to highlight your followers on the board.',
			target: 'seat:0',
			nextLabel: 'Next'
		},
		{
			id: 'rival-panel',
			kind: 'explain',
			title: 'Your opponent',
			body: 'Ada sits across from you here, showing her score, remaining followers, and the last move she made. Keep an eye on her points as you race to finish ahead.',
			target: 'seat:1',
			nextLabel: 'Next'
		},
		{
			id: 'start-tile',
			kind: 'explain',
			title: 'The start tile & your draw',
			body: 'Every game begins with this tile in the middle. On your turn, you place the drawn tile next to an existing one so every touching edge matches: road to road, town to town, meadow to meadow.',
			target: 'tile:0,0',
			nextLabel: 'Got it'
		},

		// ---- Turn 1 (Ply 0): Place tile & deploy Traveller ----
		{
			id: 't1-place',
			kind: 'action',
			title: 'Place your first tile',
			body: 'Tap the highlighted space to the east to connect your village road to the start tile, then press Next.',
			target: (ctx) => (ctx.draft?.space ? 'turn-confirm' : 'space:1,0'),
			guard: {
				ui: { space: [1, 0], rot: 0, allowTurn: false },
				nudge: 'Tap the highlighted space to the east of the start tile, then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't1-deploy',
			kind: 'action',
			title: 'Claim the road with a Traveller',
			body: 'After placing a tile, you may put one follower on a free feature of that tile. Tap the west road spot to send a Traveller, then confirm.',
			badge: 'Road: 1 pt / tile',
			target: (ctx) => (ctx.draft?.chosen === 'road2' ? 'turn-confirm' : 'spot:road2'),
			guard: {
				ui: { spot: 'road2' },
				allowAction: (a) => matchesPlay(a, 1, 0, 0, { road: 2 }),
				nudge: 'Tap the highlighted road spot on the west side, then confirm.'
			},
			completeWhen: (ctx) => ctx.ply >= 1
		},

		// ---- Turn 2 (Ply 1): Ada's turn ----
		{
			id: 't2-ada',
			kind: 'observe',
			title: "Ada's turn",
			body: 'Ada extends the north town and sends a Knight to claim it.',
			completeWhen: (ctx) => ctx.ply >= 2
		},

		// ---- Turn 3 (Ply 2): Close a road & follower returns ----
		{
			id: 't3-place',
			kind: 'action',
			title: 'Close your road to score',
			body: 'A road finishes when both ends hit a village, town or priory. Notice the flag on the west space — tap it and press Next to close your 3-tile road!',
			badge: 'Closed road: 1 pt / tile',
			target: (ctx) => (ctx.draft?.space ? 'turn-confirm' : 'space:-1,0'),
			guard: {
				ui: { space: [-1, 0], rot: 0, allowTurn: false },
				nudge: 'Tap the highlighted space to the west, then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't3-skip',
			kind: 'action',
			title: 'Deploying is optional',
			body: "You don't have to place a follower every turn. Save your supply by pressing Skip — your road will score 3 points right away and your Traveller will return home!",
			target: 'turn-confirm',
			guard: {
				ui: { spot: null },
				allowAction: (a) => matchesPlay(a, -1, 0, 0, null),
				nudge: 'Press the confirm button without picking a spot to skip deploying.'
			},
			completeWhen: (ctx) => ctx.ply >= 3
		},

		// ---- Turn 4 (Ply 3): Ada completes her town ----
		{
			id: 't4-ada',
			kind: 'observe',
			title: 'Ada closes her town',
			body: 'Watch Ada cap off her 3-tile town for 6 points (2 points per tile) and get her Knight back.',
			completeWhen: (ctx) => ctx.ply >= 4
		},

		// ---- Turn 5 (Ply 4): Towns & Banners ----
		{
			id: 't5-place',
			kind: 'action',
			title: 'Rotate & start a Banner Town',
			body: 'Completed towns score 2 points per tile plus 2 bonus points for every Banner! Tap the space south of the start tile, tap the drawn tile once to rotate the town southwest, then press Next.',
			badge: 'Town: 2 / tile + 2 / banner',
			target: (ctx) =>
				ctx.draft?.space?.x === 0 && ctx.draft?.space?.y === 1 && ctx.draft?.space?.rot === 2
					? 'turn-confirm'
					: ctx.draft?.space
						? 'drawn-tile'
						: 'space:0,1',
			guard: {
				ui: { space: [0, 1], rot: 2, allowTurn: true },
				nudge:
					'Place the tile south of the start tile (rotate until the meadow faces north), then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't5-deploy',
			kind: 'action',
			title: 'Send a Knight',
			body: 'Tap the town spot to claim this banner town with a Knight, then confirm.',
			target: (ctx) => (ctx.draft?.chosen === 'town0' ? 'turn-confirm' : 'spot:town0'),
			guard: {
				ui: { spot: 'town0' },
				allowAction: (a) => matchesPlay(a, 0, 1, 2, { town: 0 }),
				nudge: 'Tap the highlighted town spot to deploy a Knight, then confirm.'
			},
			completeWhen: (ctx) => ctx.ply >= 5
		},

		// ---- Turn 6 (Ply 5): Ada starts a road ----
		{
			id: 't6-ada',
			kind: 'observe',
			title: "Ada's turn",
			body: 'Ada starts a new road to the southeast.',
			completeWhen: (ctx) => ctx.ply >= 6
		},

		// ---- Turn 7 (Ply 6): Priories & Monks ----
		{
			id: 't7-place',
			kind: 'action',
			title: 'Place a Priory',
			body: 'Priories score 1 point for themselves plus 1 point for each of the 8 surrounding tiles — 9 points when completely surrounded! Tap the highlighted meadow space in the northeast, then press Next.',
			badge: 'Priory: up to 9 pts',
			target: (ctx) => (ctx.draft?.space ? 'turn-confirm' : 'space:1,-2'),
			guard: {
				ui: { space: [1, -2], allowTurn: true },
				nudge: 'Tap the highlighted space above the northeast town, then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't7-deploy',
			kind: 'action',
			title: 'Deploy a Monk',
			body: 'Tap the center priory spot to send a Monk, then confirm. Even tiles Ada places next to it will earn you points!',
			target: (ctx) => (ctx.draft?.chosen === 'priory' ? 'turn-confirm' : 'spot:priory'),
			guard: {
				ui: { spot: 'priory' },
				allowAction: (a) => a.kind === 'play' && a.x === 1 && a.y === -2 && a.deploy === 'priory',
				nudge: 'Tap the center priory spot to deploy a Monk, then confirm.'
			},
			completeWhen: (ctx) => ctx.ply >= 7
		},

		// ---- Turn 8 (Ply 7): Ada places next to your priory ----
		{
			id: 't8-ada',
			kind: 'observe',
			title: 'Every neighbor counts',
			body: 'Ada places a tile beside your priory — adding another point to your Monk.',
			completeWhen: (ctx) => ctx.ply >= 8
		},

		// ---- Turn 9 (Ply 8): Farmers / Herders ----
		{
			id: 't9-place',
			kind: 'action',
			title: 'Grow your town & meet Farmers',
			body: 'Tap the space below your banner town to close off its south wall, then press Next.',
			target: (ctx) => (ctx.draft?.space ? 'turn-confirm' : 'space:0,2'),
			guard: {
				ui: { space: [0, 2], rot: 2, allowTurn: true },
				nudge: 'Tap the highlighted space south of your banner town, then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't9-deploy',
			kind: 'action',
			title: 'Lay down a Herder',
			body: 'You cannot add a second Knight to a town you already hold, but you CAN send a Herder to its meadow! Herders stay until the end of the game and score 3 points for every completed town touching their field.',
			badge: 'Field: 3 pts / completed town',
			target: (ctx) => (ctx.draft?.chosen === 'meadow0' ? 'turn-confirm' : 'spot:meadow0'),
			guard: {
				ui: { spot: 'meadow0' },
				allowAction: (a) => matchesPlay(a, 0, 2, 2, { meadow: 0 }),
				nudge: 'Tap the highlighted meadow spot to deploy a Herder, then confirm.'
			},
			completeWhen: (ctx) => ctx.ply >= 9
		},

		// ---- Goal Tracker Finale (Plies 9–13) ----
		{
			id: 'finale-intro',
			kind: 'explain',
			showGoals: true,
			target: 'tiles-left',
			title: 'Final stretch: Goals to win',
			body: 'Only 5 tiles remain in the draw pile! Watch the Goal Tracker on the right as you close your banner town, score a quick town for bonus points, and pull ahead for final scoring.',
			nextLabel: 'Finish the match'
		},
		{
			id: 't10-ada',
			kind: 'observe',
			showGoals: true,
			title: "Ada's turn",
			body: 'Ada extends the east road.',
			completeWhen: (ctx) => ctx.ply >= 10
		},
		{
			id: 't11-place',
			kind: 'action',
			showGoals: true,
			title: 'Complete your banner town!',
			body: 'This tile fits right between the road and your banner town. Tap the highlighted space and press Next to close your 3-tile banner town for 8 points!',
			badge: '+8 points!',
			target: (ctx) => (ctx.draft?.space ? 'turn-confirm' : 'space:-1,1'),
			guard: {
				ui: { space: [-1, 1], rot: 0, allowTurn: true },
				nudge: 'Tap the highlighted space west of your banner town, then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't11-skip',
			kind: 'action',
			showGoals: true,
			title: 'Collect your 8 points',
			body: 'Press Skip to score your banner town right away! Your Knight returns home, and your Herder in the field now touches a completed town (+3 at game end).',
			target: 'turn-confirm',
			guard: {
				ui: { spot: null },
				allowAction: (a) => matchesPlay(a, -1, 1, 0, null),
				nudge: 'Press the confirm button to score your banner town.'
			},
			completeWhen: (ctx) => ctx.ply >= 11
		},
		{
			id: 't12-ada',
			kind: 'observe',
			showGoals: true,
			title: "Ada's turn",
			body: 'Ada places a town cap on the east side — leaving it open for you to finish!',
			completeWhen: (ctx) => ctx.ply >= 12
		},
		{
			id: 't13-place',
			kind: 'action',
			showGoals: true,
			title: 'Quick town & Priory boost',
			body: 'You can deploy a follower onto a feature that completes on the very same turn! Place this town cap beside your Priory to close a 2-tile town AND surround your Priory.',
			target: (ctx) => (ctx.draft?.space ? 'turn-confirm' : 'space:2,-2'),
			guard: {
				ui: { space: [2, -2], rot: 0, allowTurn: true },
				nudge: 'Tap the highlighted space east of your Priory, then press Next.'
			},
			completeWhen: (ctx) => ctx.draft?.move === 'deploy'
		},
		{
			id: 't13-deploy',
			kind: 'action',
			showGoals: true,
			title: 'Score 4 points immediately',
			body: 'Tap the town spot to deploy a Knight and immediately score 4 points (getting your Knight straight back)!',
			badge: 'Instant score + return',
			target: (ctx) => (ctx.draft?.chosen === 'town0' ? 'turn-confirm' : 'spot:town0'),
			guard: {
				ui: { spot: 'town0' },
				allowAction: (a) => matchesPlay(a, 2, -2, 0, { town: 0 }),
				nudge: 'Tap the town spot to claim and score the 2-tile town right away.'
			},
			completeWhen: (ctx) => ctx.ply >= 13
		},
		{
			id: 't14-ada-end',
			kind: 'observe',
			showGoals: true,
			title: 'Last tile & Final Scoring',
			body: 'Ada places the final tile! When the pile empties, every unfinished feature scores — your Priory and your Herder both pay out.',
			completeWhen: (ctx) => ctx.pub.phase === 'finished'
		},
		{
			id: 'outro',
			kind: 'explain',
			showGoals: true,
			title: 'Final scoring — You won!',
			body: 'Look at the point badges on the remaining followers: your Monk scored 7 for the priory and its neighbors, your Herder scored 3 for your completed banner town, and Ada earned 2 for her road. Tap any follower to inspect its feature, then press Finish.',
			nextLabel: 'Finish tutorial'
		}
	],
	learned: [
		'Match touching edges (road, town, meadow) when placing tiles',
		'Deploy a follower (Traveller, Knight, Monk, or Herder) on a free feature',
		'Score completed roads (1/tile), towns (2/tile + 2/banner), and priories (up to 9)',
		'Earn end-of-game points from unfinished features and Farmers (3 per completed town)'
	]
};
