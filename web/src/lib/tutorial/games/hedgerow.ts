/**
 * Hedgerow interactive tutorial, "Learn Hedgerow": the first turns of a scripted game against Ada.
 * One of each thing a turn can be: a bird, feeding, laying and drawing, and how the birds of a habitat
 * add to it. It stops when three small birds have finished the study (a whole game is 26 turns each)
 * and says how rounds and the game end.
 */
import type { Action, Food, Habitat, PrivateView, PublicView } from '#lib/engine/hedgerow.js';
import type { BotMove, StepContext, TutorialDef, TutorialStep } from '../types.js';

/** What the learner has in hand at the table (`Moves`). */
export interface HedgerowDraft {
	card: number | null;
	habitat: Habitat | null;
	laid: { habitat: Habitat; col: number }[];
	/** Setting up: cards of the birds kept, the card of the study, the foods. */
	kept: number[];
	study: number | null;
	foods: Food[];
}

type Ctx = StepContext<PublicView, PrivateView, HedgerowDraft>;
type Step = TutorialStep<PublicView, PrivateView, Action, HedgerowDraft>;

// ---- the birds, in the order they are dealt (a card is its place in that order)
const TREECREEPER = 113;
const REED_WARBLER = 127;
const WILLOW_WARBLER = 123;
const DECK = [
	...[TREECREEPER, 20, REED_WARBLER, 110, 69], // you: cards 0–4
	...[7, 112, 66, 60, 42], // Ada, with a Mallard and a Nuthatch: 5–9
	...[80, WILLOW_WARBLER, 6], // the path: 10–12
	107 // the bird that fills it up
];
const [POCKET_SIZED, LONG_SHADOWS] = [16, 15];
/** Studies are cards 200 and up, and follow the 180 birds in the piles. */
const STUDY = 200;
const POCKET_CARD = 180;

const COPSE = { habitat: 'copse', col: 0 } as const;
const MERE = { habitat: 'mere', col: 0 } as const;

const bot = (ply: number, ...actions: Action[]): BotMove<Action>[] =>
	actions.map((action, i) => ({ ply: ply + i, seat: 1, action }));

const after =
	(n: number) =>
	({ ply }: Ctx) =>
		ply >= n;
/** Playing a bird: the card, then its space, then the price if there is one to agree to. */
const playAt =
	(card: number, bird: number, spot: string) =>
	({ draft }: Ctx) =>
		draft?.habitat ? 'play' : draft?.card === card ? `spot:${spot}` : `card:${bird}`;
const plays = (bird: number, habitat: Habitat, nudge: string): Step['guard'] => ({
	allowAction: (a) => a.type === 'play' && a.bird === bird && a.habitat === habitat,
	nudge
});
const skips: Step['guard'] = { allowAction: (a) => a.type === 'skip', nudge: 'Say no for now.' };

const FOODS: Food[] = ['grub', 'seed', 'berry'];
const KEPT = [
	[0, TREECREEPER],
	[2, REED_WARBLER]
] as const;
function keepNext({ draft }: Ctx): string {
	const bird = KEPT.find(([card]) => !draft?.kept.includes(card));
	if (bird) return `card:${bird[1]}`;
	const food = FOODS.find((f) => !draft?.foods.includes(f));
	if (food) return `food:${food}`;
	return draft?.study === POCKET_CARD ? 'keep-go' : `study:${POCKET_SIZED}`;
}

export const hedgerowTutorial: TutorialDef<PublicView, PrivateView, Action, HedgerowDraft> = {
	id: 'hedgerow-basics',
	game: 'hedgerow',
	title: 'Learn Hedgerow',
	summary: 'Settle three small birds: feed, lay, draw, and see each habitat grow with its birds.',
	duration: '4 min',
	seats: 2,
	humanSeat: 0,
	botNames: ['Ada'],
	config: {},
	script: {
		shuffles: [DECK, [STUDY + POCKET_SIZED, STUDY + LONG_SHADOWS, STUDY, STUDY + 1]],
		// the surveys, who starts, the five dice
		randoms: [0, 0, 0, 3, 4, 0, 1]
	},
	botMoves: [
		...bot(1, { type: 'keep', birds: [5, 6], study: POCKET_CARD + 3, food: [1, 1, 0, 1, 0] }),
		...bot(3, { type: 'use', habitat: 'copse' }, { type: 'take', face: 'fish', food: 'fish' }),
		...bot(8, { type: 'play', card: 5, bird: 7, habitat: 'mere', food: [0, 0, 0, 0, 0], eggs: [] }),
		...bot(10, { type: 'use', habitat: 'meadow' }, { type: 'lay', spots: [MERE, MERE], pay: null }),
		...bot(14, { type: 'use', habitat: 'copse' }, { type: 'take', face: 'seed', food: 'seed' }),
		...bot(20, { type: 'use', habitat: 'meadow' }, { type: 'lay', spots: [MERE, MERE], pay: null })
	],
	steps: [
		{
			id: 'welcome',
			kind: 'explain',
			title: 'Welcome to Hedgerow',
			body: 'Fill your reserve with birds. Each one is worth points, and makes the habitat it lives in better at what it does.',
			nextLabel: 'Show me'
		},
		{
			id: 'keep',
			kind: 'action',
			title: 'What you start with',
			body: 'You are dealt five birds and five foods, and keep five things in all. Big birds cost a lot, so keep the two small ones, three foods, and the study Pocket Sized.',
			badge: 'A study is a secret goal',
			target: keepNext,
			guard: {
				allowAction: (a) =>
					a.type === 'keep' &&
					a.study === POCKET_CARD &&
					a.birds.length === 2 &&
					KEPT.every(([card]) => a.birds.includes(card)) &&
					a.food.slice(0, 3).every((n) => n === 1),
				nudge: 'Keep the Treecreeper, the Reed Warbler, a grub, a seed, a berry and Pocket Sized.'
			},
			completeWhen: after(1)
		},
		{
			id: 'ada-keeps',
			kind: 'observe',
			title: 'Ada chooses too',
			body: 'You only see how many birds she keeps.',
			completeWhen: after(2)
		},
		{
			id: 'treecreeper',
			kind: 'action',
			title: 'Play the Treecreeper',
			body: 'It lives in the Copse and costs a seed. A bird always goes in the first free space from the left.',
			badge: 'Any 2 foods can stand for 1',
			target: playAt(0, TREECREEPER, 'copse:0'),
			guard: plays(TREECREEPER, 'copse', 'Play the Treecreeper into the Copse.'),
			completeWhen: after(3)
		},
		{
			id: 'ada-feeds',
			kind: 'observe',
			title: 'Ada feeds',
			body: 'She takes a fish from the birdfeeder. Everyone shares these dice.',
			target: 'feeder',
			completeWhen: after(5)
		},
		{
			id: 'feed',
			kind: 'action',
			title: 'Use the Copse',
			body: 'A turn is either a bird or a habitat. The Copse gives food: press it, then take the grub from the birdfeeder.',
			target: ({ ply }) => (ply < 6 ? 'use:copse' : 'die:grub'),
			guard: {
				allowAction: (a) =>
					(a.type === 'use' && a.habitat === 'copse') || (a.type === 'take' && a.food === 'grub'),
				nudge: 'Use the Copse and take a grub.'
			},
			completeWhen: after(7)
		},
		{
			id: 'no-extra',
			kind: 'action',
			title: 'One more?',
			body: 'With 1, 3 or 5 birds in a habitat you can buy one more: here a food, for a bird card. Yours is worth more, so say no.',
			target: 'skip',
			guard: skips,
			completeWhen: after(8)
		},
		{
			id: 'called',
			kind: 'explain',
			title: 'Your bird helped',
			body: 'After you use a habitat, the birds in it call, from right to left. The Treecreeper says “Gain 1 grub”, so you got two.',
			badge: 'This is how a reserve grows',
			target: 'spot:copse:0'
		},
		{
			id: 'ada-plays',
			kind: 'observe',
			title: 'Ada plays a bird',
			body: 'Tap her card at any time to look at her reserve.',
			target: 'rival:1',
			completeWhen: after(9)
		},
		{
			id: 'reed-warbler',
			kind: 'action',
			title: 'Now the Reed Warbler',
			body: 'This one lives at the Mere and costs a grub.',
			badge: '3 points',
			target: playAt(2, REED_WARBLER, 'mere:0'),
			guard: plays(REED_WARBLER, 'mere', 'Play the Reed Warbler into the Mere.'),
			completeWhen: after(10)
		},
		{
			id: 'ada-lays',
			kind: 'observe',
			title: 'Ada lays eggs',
			body: 'Two of them, on her Mallard.',
			completeWhen: after(12)
		},
		{
			id: 'lay',
			kind: 'action',
			title: 'Lay eggs in the Meadow',
			body: 'You get two eggs. Put one on each bird; each card shows how many it has room for.',
			badge: 'An egg is a point',
			target: ({ ply, draft }) =>
				ply < 13
					? 'use:meadow'
					: (['spot:copse:0', 'spot:mere:0'][draft?.laid.length ?? 0] ?? 'lay'),
			guard: {
				allowAction: (a) =>
					(a.type === 'use' && a.habitat === 'meadow') ||
					(a.type === 'lay' && new Set(a.spots.map((s) => s.habitat)).size === 2),
				nudge: 'Use the Meadow and lay one egg on each of your birds.'
			},
			completeWhen: after(14)
		},
		{
			id: 'ada-feeds-2',
			kind: 'observe',
			title: 'Ada’s turn',
			body: 'She feeds again. When the birdfeeder is empty, all five dice are rolled.',
			completeWhen: after(16)
		},
		{
			id: 'draw',
			kind: 'action',
			title: 'Draw a bird at the Mere',
			body: 'The Mere gives bird cards: one of the three in the bird tray, or the top of the deck unseen. Take the Willow Warbler.',
			target: ({ ply }) => (ply < 17 ? 'use:mere' : 'path:1'),
			guard: {
				allowAction: (a) =>
					(a.type === 'use' && a.habitat === 'mere') || (a.type === 'drawPath' && a.slot === 1),
				nudge: 'Use the Mere and take the Willow Warbler.'
			},
			completeWhen: after(18)
		},
		{
			id: 'no-extra-2',
			kind: 'action',
			title: 'Keep your eggs',
			body: 'One more card would cost you an egg. Say no.',
			target: 'skip',
			guard: skips,
			completeWhen: after(19)
		},
		{
			id: 'warbler-calls',
			kind: 'action',
			title: 'The Reed Warbler calls',
			body: 'It lays an egg on any bird. Put it on the Treecreeper.',
			target: ({ draft }) => (draft?.laid.length ? 'lay' : 'spot:copse:0'),
			guard: {
				allowAction: (a) => a.type === 'lay' && a.spots[0]?.habitat === COPSE.habitat,
				nudge: 'Lay the egg on the Treecreeper.'
			},
			completeWhen: after(20)
		},
		{
			id: 'ada-lays-2',
			kind: 'observe',
			title: 'Ada’s turn',
			body: 'More eggs for her Mallard.',
			completeWhen: after(22)
		},
		{
			id: 'willow-warbler',
			kind: 'action',
			title: 'A second bird in the Copse',
			body: 'Spaces further along cost eggs too: the second and third 1, the last two 2. Play the Willow Warbler and pay an egg.',
			target: playAt(11, WILLOW_WARBLER, 'copse:1'),
			guard: plays(WILLOW_WARBLER, 'copse', 'Play the Willow Warbler into the Copse.'),
			completeWhen: after(23)
		},
		{
			id: 'study-done',
			kind: 'explain',
			title: 'Three small birds',
			body: 'That is enough for Pocket Sized: 3 points at the end, and more with five. And with 2 birds, the Copse now gives 2 food.',
			target: 'studies'
		},
		{
			id: 'surveys',
			kind: 'explain',
			title: 'Round goals',
			body: 'There are four rounds, of 8, 7, 6 and 5 turns. Each ends by counting a goal: this one asks who has the most birds in the Copse.',
			target: 'surveys'
		},
		{
			id: 'end',
			kind: 'explain',
			title: 'How you win',
			body: 'After the last round add up your birds, eggs, stored food, tucked cards, round goals and studies.',
			badge: 'Most points wins',
			target: 'my-mat',
			nextLabel: 'Finish'
		}
	],
	goals: [],
	learned: [
		'A turn is one thing: play a bird, or use a habitat.',
		'The Copse feeds, the Meadow lays, the Mere draws. More birds there, more of it.',
		'Then the birds living there call, from right to left.',
		'Birds cost food, and eggs from the second space on.',
		'A goal is counted after each round. Studies count at the end.'
	]
};
