/**
 * Colossi interactive tutorial, "Learn Colossi": the whole first age of a scripted game with Ada on
 * your left and Basil on your right, and the first pick of the second. Every use of a card comes up:
 * goods, buying, choosing whom to pay, selling, a stage, strength, both conflicts and a free building.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/colossi.js';
import type { BotMove, StepContext, TutorialDef, TutorialStep } from '../types.js';

/** What the learner has in hand at the table (`Choice`). */
export interface ColossiDraft {
	card: number | null;
	way: Record<'build' | 'raise' | 'sell', number>;
}
type Ctx = StepContext<PublicView, PrivateView, ColossiDraft>;
type Step = TutorialStep<PublicView, PrivateView, Action, ColossiDraft>;

// ---- The buildings used, by their number in rules.json ----
export const B = {
	cedarGrove: 0,
	graniteLedge: 1,
	copperSeam: 2,
	saltPans: 3,
	woodedRidge: 4,
	dryLakebed: 5,
	dyeVats: 10,
	faienceKiln: 11,
	incenseYard: 12,
	tomb: 13,
	fountainCourt: 14,
	festivalGround: 15,
	dawnRoad: 17,
	duskRoad: 18,
	harbourScales: 19,
	watchPosts: 21,
	slingersYard: 22,
	shieldMakers: 23,
	nightTerrace: 25,
	countingHouse: 26,
	herbGarden: 27,
	logRafts: 28,
	purpleQuay: 32,
	waterStair: 35,
	hallOfNames: 37,
	camelYards: 40,
	chariotSheds: 45,
	chartRoom: 49
} as const;

/** Three hands of seven. In the first age a hand goes to the left: yours to Ada, hers to Basil. */
const FIRST: number[] = [
	...[B.cedarGrove, B.dyeVats, B.shieldMakers, B.herbGarden], // you, Ada, Basil, you
	...[B.fountainCourt, B.dawnRoad, B.saltPans],
	...[B.graniteLedge, B.watchPosts, B.countingHouse, B.nightTerrace], // Ada, Basil, you, Ada
	...[B.copperSeam, B.festivalGround, B.duskRoad],
	...[B.woodedRidge, B.tomb, B.incenseYard, B.harbourScales], // Basil, you, Ada, Basil
	...[B.slingersYard, B.faienceKiln, B.dryLakebed]
];
const SECOND = [
	...[B.hallOfNames, B.logRafts, B.waterStair, B.camelYards],
	...[B.chartRoom, B.chariotSheds, B.purpleQuay]
];
/** The slot a card of the first age lies in: its place in the deal. */
const slot = (building: number) => FIRST.indexOf(building);
/** The Tidegate for you, the Skywheel for Ada, the Winged Bull for Basil (`hand_out_monuments`). */
const MONUMENTS = (0 + 7 * 4 + 7 * 6 * 2) << 7;

const FREE = { left: 0, right: 0 };
export const build = (building: number, pay = FREE): Action => ({
	type: 'build',
	card: slot(building),
	building,
	pay,
	means: 'paid'
});
/** What Ada, then Basil, do with each of their six cards. */
const OTHERS: [Action, Action][] = [
	[build(B.graniteLedge), build(B.woodedRidge)],
	[build(B.dyeVats), build(B.watchPosts)],
	[build(B.incenseYard), build(B.shieldMakers)],
	[build(B.nightTerrace), build(B.harbourScales)],
	[build(B.fountainCourt), build(B.copperSeam)],
	[build(B.faienceKiln), { type: 'sell', card: slot(B.dawnRoad) }]
];

/** Where to tap: the card, then what it is for. */
const use =
	(building: number, deed: 'build' | 'raise' | 'sell') =>
	({ priv, draft }: Ctx) => {
		const held = priv?.hand.find((h) => h.building === building);
		return held && draft?.card === held.card ? `deed:${deed}` : `card:${building}`;
	};
const after =
	(n: number) =>
	({ ply }: Ctx) =>
		ply >= n;
const builds = (building: number, nudge: string): Step['guard'] => ({
	allowAction: (a) => a.type === 'build' && a.building === building,
	nudge
});
/** You pick first, then the others: three actions a pick. */
const shown = (pick: number) => after(pick * 3);

export const colossiTutorial: TutorialDef<PublicView, PrivateView, Action, ColossiDraft> = {
	id: 'colossi-basics',
	game: 'colossi',
	title: 'Learn Colossi',
	summary: 'Play a whole first age: goods, buying from neighbours, a stage and two conflicts.',
	duration: '4 min',
	seats: 3,
	humanSeat: 0,
	botNames: ['Ada', 'Basil'],
	config: { sides: 'day' },
	script: { shuffles: [[], FIRST, SECOND], randoms: [MONUMENTS] },
	botMoves: OTHERS.flatMap(([ada, basil], i): BotMove<Action>[] => [
		{ ply: i * 3 + 1, seat: 1, action: ada },
		{ ply: i * 3 + 2, seat: 2, action: basil }
	]),
	steps: [
		{
			id: 'welcome',
			kind: 'explain',
			title: 'Welcome to Colossi',
			body: 'Raise a city and its monument over three ages. Most points wins.',
			nextLabel: 'Show me'
		},
		{
			id: 'city',
			kind: 'explain',
			title: 'This is your city',
			body: 'The Tidegate is your monument. It makes one salt every turn, and you have 3 coins.',
			target: 'my-goods'
		},
		{
			id: 'neighbours',
			kind: 'explain',
			title: 'Your neighbours',
			body: 'Ada is on your left, Basil on your right. You buy goods from them, and fight them at the end of each age.',
			target: 'near:left'
		},
		{
			id: 'cedar',
			kind: 'action',
			title: 'Build Cedar Grove',
			body: 'Everyone picks one card at the same time. This one is free and makes cedar every turn. Tap it, then Build.',
			target: use(B.cedarGrove, 'build'),
			guard: builds(B.cedarGrove, 'Build Cedar Grove.'),
			completeWhen: after(1)
		},
		{
			id: 'reveal',
			kind: 'observe',
			title: 'All cards are shown together',
			body: 'Then everyone hands the rest to the player on their left.',
			completeWhen: shown(1)
		},
		{
			id: 'tomb',
			kind: 'action',
			title: 'Buy what you lack',
			body: 'This is Basil’s old hand. Founder’s Tomb needs a granite, and both neighbours make it: buy one for 2 coins, from either.',
			target: use(B.tomb, 'build'),
			guard: builds(B.tomb, 'Build Founder’s Tomb.'),
			completeWhen: after(4)
		},
		{
			id: 'reveal-2',
			kind: 'observe',
			title: 'Your coins go to your neighbour',
			body: 'They still have their granite: a good can be used and sold in the same turn.',
			completeWhen: shown(2)
		},
		{
			id: 'sell',
			kind: 'action',
			title: 'Sell a card',
			body: 'You have 1 coin left. Counting House needs faience you can’t pay for, so sell it. Nobody sees what you sold.',
			target: use(B.countingHouse, 'sell'),
			guard: {
				allowAction: (a) => a.type === 'sell' && a.card === slot(B.countingHouse),
				nudge: 'Sell Counting House.'
			},
			completeWhen: after(7)
		},
		{
			id: 'reveal-3',
			kind: 'observe',
			title: 'Three coins for you',
			body: 'Basil is building for war. Keep an eye on his strength.',
			completeWhen: shown(3)
		},
		{
			id: 'raise',
			kind: 'action',
			title: 'Raise your monument',
			body: 'Your first stage takes 2 cedar: you make one and Basil sells one. Any card will do, it is only buried under the stage. Use Herb Garden.',
			target: use(B.herbGarden, 'raise'),
			guard: {
				allowAction: (a) => a.type === 'raise' && a.card === slot(B.herbGarden),
				nudge: 'Raise the first stage with Herb Garden.'
			},
			completeWhen: after(10)
		},
		{
			id: 'reveal-4',
			kind: 'observe',
			title: 'The first stage stands',
			body: 'It is worth 3 points at the end.',
			completeWhen: shown(4)
		},
		{
			id: 'slingers',
			kind: 'action',
			title: 'Get some strength',
			body: 'The age is nearly over and conflicts are coming. Slingers’ Yard takes the salt your monument makes.',
			target: use(B.slingersYard, 'build'),
			guard: builds(B.slingersYard, 'Build Slingers’ Yard.'),
			completeWhen: after(13)
		},
		{
			id: 'reveal-5',
			kind: 'observe',
			title: 'One strength',
			body: 'More than Ada has, less than Basil.',
			completeWhen: shown(5)
		},
		{
			id: 'festival',
			kind: 'action',
			title: 'The last pick',
			body: 'Two cards left: use one, the other is thrown away. Festival Ground is free and worth 2 points.',
			target: use(B.festivalGround, 'build'),
			guard: builds(B.festivalGround, 'Build Festival Ground.'),
			completeWhen: after(16)
		},
		{
			id: 'conflicts',
			kind: 'observe',
			title: 'The age ends in conflicts',
			body: 'Your strength against each neighbour: 1 point for a win, 1 lost for a defeat. Wins are worth 3 in the second age and 5 in the third.',
			completeWhen: shown(6)
		},
		{
			id: 'names',
			kind: 'action',
			title: 'A building for free',
			body: 'The second age, and seven new cards. Hall of Names is free if Founder’s Tomb stands in your city, and yours does.',
			target: use(B.hallOfNames, 'build'),
			guard: builds(B.hallOfNames, 'Build Hall of Names.'),
			completeWhen: after(19)
		},
		{
			id: 'end',
			kind: 'explain',
			title: 'How it goes on',
			body: 'In the second age hands go to the right, in the third to the left again. After the third everything is counted: conflicts, coins, monument, buildings and guilds.',
			nextLabel: 'Finish'
		}
	],
	goals: [],
	learned: [
		'Everyone picks one card at once: build it, raise a stage with it, or sell it for 3 coins.',
		'Your goods come back every turn. What you lack costs 2 coins from a neighbour who makes it.',
		'After each age your strength is compared with both neighbours.',
		'Some buildings make a later one free: the card says which.'
	]
};
