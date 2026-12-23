/**
 * Marchwall interactive tutorial: a scripted match of 14 tiles against Ada, with farmers, from the
 * first tile to the final count. Each turn of yours is two short steps, laying the tile and what
 * goes with it; the card waits for every scoring to be told before it says the next thing.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/marchwall.js';
import type { TutorialDef, TutorialStep } from '../types.js';

/** The turn as the learner has drafted it (`games/marchwall/draft.svelte.ts`). */
export interface MarchwallDraft {
	myMove: boolean;
	space: { x: number; y: number; rot: number } | null;
	turned: number;
	chosen: string | null;
}

type Step = TutorialStep<PublicView, PrivateView, Action, MarchwallDraft>;
type Words = Pick<Step, 'id' | 'title' | 'body' | 'badge' | 'showGoals'> & { nudge: string };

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

/** Lay the tile at `(x, y)`, turned `rot` (any way it fits, without one). */
function lay(o: Words & { x: number; y: number; rot?: number }): Step {
	const { x, y, rot, nudge, ...words } = o;
	const there = (d: MarchwallDraft | null) => d?.space?.x === x && d.space.y === y;
	return {
		...words,
		kind: 'action',
		target: ({ draft }) => (there(draft) ? 'drawn-tile' : `space:${x},${y}`),
		guard: { ui: { space: [x, y], rot, allowConfirm: false, spot: null }, nudge },
		completeWhen: ({ draft }) => there(draft) && (rot === undefined || draft!.space!.rot === rot)
	};
}

/** Send the tile at `(x, y)`, with a follower on `spot` or none. */
function play(
	o: Words & { x: number; y: number; spot: string | null; ply: number; action: Partial<Action> }
): Step {
	const { x, y, spot, ply, action, nudge, ...words } = o;
	return {
		...words,
		kind: 'action',
		target: ({ draft }) =>
			!draft?.space ? `space:${x},${y}` : draft.chosen === spot ? 'turn-confirm' : `spot:${spot}`,
		guard: {
			ui: { space: [x, y], spot, allowTurn: false },
			allowAction: (a) =>
				a.x === x &&
				a.y === y &&
				(action.rot === undefined || a.rot === action.rot) &&
				JSON.stringify(a.deploy) === JSON.stringify(action.deploy),
			nudge
		},
		completeWhen: (ctx) => ctx.ply > ply
	};
}

/** Watch Ada's turn. */
const watch = (id: string, ply: number, title: string, body: string, showGoals = false): Step => ({
	id,
	kind: 'observe',
	title,
	body,
	showGoals,
	completeWhen: (ctx) => ctx.ply > ply
});

export const marchwallTutorial: TutorialDef<PublicView, PrivateView, Action, MarchwallDraft> = {
	id: 'marchwall-basics',
	game: 'marchwall',
	title: 'Learn Marchwall',
	summary: 'Play a short guided match covering tiles, followers, scoring, priories and farmers.',
	duration: '5 min',
	goalsDock: 'mid-right',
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
			label: 'Finish your banner town',
			progress: (pub, me) => ({
				done: pub.events.some(
					(e) => e.kind === 'scored' && e.feature === 'town' && !e.last && e.seats.includes(me)
				)
			})
		},
		{
			id: 'reach-15',
			label: 'Reach 15 points',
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
		{
			id: 'welcome',
			kind: 'explain',
			title: 'Welcome to Marchwall',
			body: 'Build a map together, one tile a turn, and send followers to claim what is on it. Most points when the tiles run out wins.',
			nextLabel: "Let's play"
		},
		{
			id: 'you',
			kind: 'explain',
			title: 'You',
			body: 'Your points, and how many of your 7 followers are at home, ready to be sent.',
			target: 'my-mat'
		},
		{
			id: 'start-tile',
			kind: 'explain',
			title: 'The map',
			body: 'It grows from this tile. A tile goes beside another, and touching edges must match: road to road, town to town, field to field.',
			target: 'tile:0,0'
		},

		lay({
			id: 't1-place',
			title: 'Lay your first tile',
			body: 'This is the tile you drew. The marked spaces are where it fits. Tap the one to the east, so the roads join.',
			x: 1,
			y: 0,
			rot: 0,
			nudge: 'Tap the marked space to the east of the first tile.'
		}),
		play({
			id: 't1-deploy',
			title: 'Claim the road',
			body: 'One follower may go with the tile, onto something free. Send a traveller to the west road, then confirm. Nothing is final until you do.',
			badge: 'Road: 1 point a tile',
			x: 1,
			y: 0,
			spot: 'road2',
			ply: 0,
			action: { rot: 0, deploy: { road: 2 } },
			nudge: 'Pick the road on the west side, then confirm.'
		}),
		watch('t2-ada', 1, 'Ada’s turn', 'She adds to the north town and sends a knight to hold it.'),

		lay({
			id: 't3-place',
			title: 'Finish your road',
			body: 'A road is finished when both its ends are closed. The flag marks a space where your tile can finish something.',
			badge: 'Road: 1 point a tile',
			x: -1,
			y: 0,
			rot: 0,
			nudge: 'Tap the space with the flag, to the west.'
		}),
		play({
			id: 't3-keep',
			title: 'Keep your followers home',
			body: 'You don’t have to send one. Place the tile alone: the road pays you 3 and your traveller comes home.',
			x: -1,
			y: 0,
			spot: null,
			ply: 2,
			action: { rot: 0, deploy: null },
			nudge: 'Don’t pick a follower this time. Just place the tile.'
		}),
		watch(
			't4-ada',
			3,
			'Ada finishes her town',
			'Towns pay 2 points a tile. Hers has 3 tiles, so 6 points, and her knight comes home.'
		),

		lay({
			id: 't5-place',
			title: 'Turn a tile',
			body: 'Tap the space south of the first tile, then turn your tile until the town faces south and west.',
			badge: 'Town: 2 a tile, 2 a banner',
			x: 0,
			y: 1,
			rot: 2,
			nudge: 'South of the first tile, turned so the field faces north.'
		}),
		play({
			id: 't5-deploy',
			title: 'Send a knight',
			body: 'The banner on this town is worth 2 more points. Send a knight to hold it.',
			x: 0,
			y: 1,
			spot: 'town0',
			ply: 4,
			action: { rot: 2, deploy: { town: 0 } },
			nudge: 'Pick the town, then confirm.'
		}),
		watch('t6-ada', 5, 'Ada’s turn', 'She starts a road in the south-east.'),

		lay({
			id: 't7-place',
			title: 'A priory',
			body: 'A priory pays 1 point for itself and 1 for each of the 8 spaces round it that has a tile. Lay it in the north-east.',
			badge: 'Priory: up to 9 points',
			x: 1,
			y: -2,
			nudge: 'Tap the marked space north of Ada’s town.'
		}),
		play({
			id: 't7-deploy',
			title: 'Send a monk',
			body: 'Every tile laid round it counts for you, Ada’s too.',
			x: 1,
			y: -2,
			spot: 'priory',
			ply: 6,
			action: { deploy: 'priory' },
			nudge: 'Pick the priory, then confirm.'
		}),
		watch('t8-ada', 7, 'One more for you', 'Ada has to build beside your priory.'),

		lay({
			id: 't9-place',
			title: 'Close the south wall',
			body: 'This tile fits under your banner town.',
			x: 0,
			y: 2,
			rot: 2,
			nudge: 'Tap the space south of your banner town.'
		}),
		play({
			id: 't9-deploy',
			title: 'Lay down a herder',
			body: 'The town is already yours, but the field is free. A herder stays to the end and pays 3 for each finished town beside the field.',
			badge: 'Field: 3 points a town',
			x: 0,
			y: 2,
			spot: 'meadow0',
			ply: 8,
			action: { rot: 2, deploy: { meadow: 0 } },
			nudge: 'Pick the field, then confirm.'
		}),

		{
			id: 'finale',
			kind: 'explain',
			showGoals: true,
			target: 'tiles-left',
			title: 'The last 5 tiles',
			body: 'When they run out, whatever is unfinished is counted. Finish your town, then stay ahead of Ada.',
			nextLabel: 'Finish the match'
		},
		watch('t10-ada', 9, 'Ada’s turn', 'She makes the east road longer.', true),
		lay({
			id: 't11-place',
			showGoals: true,
			title: 'Finish your banner town',
			body: 'This tile closes its last open side.',
			badge: '8 points',
			x: -1,
			y: 1,
			rot: 0,
			nudge: 'Tap the space west of your banner town.'
		}),
		play({
			id: 't11-keep',
			showGoals: true,
			title: 'Take your 8 points',
			body: 'The button says what the turn pays before you send it. Your herder now has a finished town beside it too.',
			x: -1,
			y: 1,
			spot: null,
			ply: 10,
			action: { rot: 0, deploy: null },
			nudge: 'Just place the tile, without a follower.'
		}),
		watch('t12-ada', 11, 'Ada’s turn', 'She leaves half a town open in the east.', true),
		lay({
			id: 't13-place',
			showGoals: true,
			title: 'Finish it for yourself',
			body: 'No one holds that town. Lay this tile against it, next to your priory.',
			x: 2,
			y: -2,
			rot: 0,
			nudge: 'Tap the space east of your priory.'
		}),
		play({
			id: 't13-deploy',
			showGoals: true,
			title: 'Claim it as it closes',
			body: 'A follower sent to something the tile finishes is paid at once and comes straight home.',
			badge: '4 points at once',
			x: 2,
			y: -2,
			spot: 'town0',
			ply: 12,
			action: { rot: 0, deploy: { town: 0 } },
			nudge: 'Pick the town, then confirm.'
		}),
		{
			...watch(
				't14-end',
				13,
				'The final count',
				'Ada lays the last tile. Now each unfinished thing pays whoever holds it, one at a time.',
				true
			),
			completeWhen: (ctx) => ctx.pub.phase === 'finished'
		},
		{
			id: 'outro',
			kind: 'explain',
			showGoals: true,
			title: 'You win, 25 to 8',
			body: 'The number over each follower is what it earned at the end: 7 for your priory, 3 for your herder, 2 for Ada’s road.',
			nextLabel: 'Finish'
		}
	],
	learned: [
		'Touching edges must match: road, town, field',
		'One follower may go with each tile, onto something free',
		'Roads pay 1 a tile, towns 2 a tile and 2 a banner, priories up to 9',
		'At the end the unfinished is counted, and fields pay 3 for each finished town'
	]
};
