/**
 * Mainline interactive tutorial, "Learn Mainline": the first seven turns of a scripted game against
 * Ada. Two tickets, one of each kind of link: an open route, a ferry, a tunnel that costs more, and a
 * station that borrows Ada's route. It stops there (a whole game is about 45 trains each) and says
 * how the game ends and what counts.
 */
import type { Action, HandCard, PrivateView, PublicView } from '#lib/engine/mainline.js';
import type { Mode } from '#lib/games/mainline/marks.js';
import type { BotMove, StepContext, TutorialDef, TutorialStep } from '../types.js';

/** What the learner has in hand at the table (`Moves`). */
export interface MainlineDraft {
	mode: Mode;
	route: number | null;
	city: number | null;
	/** Cards of the tickets picked. */
	kept: number[];
}

type Ctx = StepContext<PublicView, PrivateView, MainlineDraft>;
type Step = TutorialStep<PublicView, PrivateView, Action, MainlineDraft>;

// ---- The deal: a deck's top is its front. Faces: 0–7 the colours, 8 a locomotive, 16 + ticket ----
const [PURPLE, BLUE, ORANGE, WHITE, GREEN, YELLOW, BLACK, RED, LOCO] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const TOP = [
	...[GREEN, GREEN, LOCO, BLUE], // you: cards 0–3
	...[BLUE, BLUE, BLUE, WHITE], // Ada: 4–7
	...[BLUE, RED, YELLOW, WHITE, PURPLE], // the row: 8–12
	...[BLACK, RED], // 13 into the row, 14 yours
	...[GREEN, YELLOW], // Ada
	...[ORANGE, ORANGE], // Ada
	...[LOCO, RED], // 19 into the row, 20 yours
	...[PURPLE, BLACK], // Ada
	...[BLUE, RED, WHITE], // turned up in the tunnel: one matches
	...[WHITE, GREEN], // Ada
	YELLOW, // 28 into the row
	...[PURPLE, ORANGE] // Ada
];
/** `top`, then whatever is left of `all`, spread out so no run of one colour follows. */
function stacked(top: number[], all: number[]): number[] {
	const left = [...all];
	for (const c of top) left.splice(left.indexOf(c), 1);
	const n = left.length;
	return [...top, ...left.map((_, i) => left[(i * 37) % n])];
}
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
const TRAINS = range(0, 110).map((i) => (i < 96 ? Math.floor(i / 12) : LOCO));
const FACE = 16;
const LONG = 6;

// ---- The two tickets, and the links that finish them ----
const NORTH = 38; // Frankfurt – København
const SOUTH = 37; // Sofia – Smyrna
/** The cards those tickets are (the long pile is 110–115, the others follow). */
const NORTH_CARD = 116;
const SOUTH_CARD = 117;
const FRANKFURT_ESSEN = 16;
const ESSEN_KOBENHAVN = 33;
const SMYRNA_CONSTANTINOPLE = 71;
const SOFIA_CONSTANTINOPLE = 79;
const SOFIA = 29;

const draws = (ply: number): BotMove<Action>[] => [
	{ ply, seat: 1, action: { type: 'takeDeck' } },
	{ ply: ply + 1, seat: 1, action: { type: 'takeDeck' } }
];

/** Where to tap to build `route`: the button, the route, then the payment. */
const buildAt =
	(route: number) =>
	({ draft }: Ctx) =>
		draft?.route === route ? 'pay-now' : draft?.mode === 'route' ? `route:${route}` : 'build';

const claims = (route: number, nudge: string): Step['guard'] => ({
	allowAction: (a) => a.type === 'claim' && a.route === route,
	nudge
});
const after =
	(n: number) =>
	({ ply }: Ctx) =>
		ply >= n;
const mine = (c: Ctx, colour: HandCard['colour']) =>
	c.priv?.hand.filter((h) => h.colour === colour).length ?? 0;

export const mainlineTutorial: TutorialDef<PublicView, PrivateView, Action, MainlineDraft> = {
	id: 'mainline-basics',
	game: 'mainline',
	title: 'Learn Mainline',
	summary:
		'Keep two tickets, then join their cities: an open route, a ferry, a tunnel and a station.',
	duration: '4 min',
	seats: 2,
	humanSeat: 0,
	botNames: ['Ada'],
	config: {},
	script: {
		shuffles: [
			stacked(TOP, TRAINS),
			stacked([FACE + 5, FACE + 1], range(FACE, LONG)),
			stacked(
				[NORTH, SOUTH, 18, 36, 39, 12].map((t) => FACE + t),
				range(FACE + LONG, 40)
			)
		],
		randoms: [0]
	},
	botMoves: [
		{ ply: 1, seat: 1, action: { type: 'keepTickets', cards: [119, 120] } },
		...draws(4),
		{ ply: 7, seat: 1, action: { type: 'claim', route: SOFIA_CONSTANTINOPLE, cards: [4, 5, 6] } },
		...draws(9),
		...draws(13),
		...draws(17),
		...draws(20)
	],
	steps: [
		{
			id: 'welcome',
			kind: 'explain',
			title: 'Welcome to Mainline',
			body: 'Build railways across Europe. You score for every route you build, and for joining the cities on your secret tickets.',
			nextLabel: 'Show me'
		},
		{
			id: 'tickets',
			kind: 'action',
			title: 'Choose your tickets',
			body: 'A ticket pays its points if your trains join its two cities by the end, and costs you those points if they don’t. Keep Frankfurt – København and Sofia – Smyrna.',
			badge: 'Keep at least 2',
			target: ({ draft }) =>
				!draft?.kept.includes(NORTH_CARD)
					? `offer:${NORTH}`
					: !draft.kept.includes(SOUTH_CARD)
						? `offer:${SOUTH}`
						: 'keep',
			guard: {
				allowAction: (a) =>
					a.type === 'keepTickets' &&
					a.cards.length === 2 &&
					a.cards.includes(NORTH_CARD) &&
					a.cards.includes(SOUTH_CARD),
				nudge: 'Keep just Frankfurt – København and Sofia – Smyrna.'
			},
			completeWhen: after(1)
		},
		{
			id: 'ada-tickets',
			kind: 'observe',
			title: 'Ada chooses too',
			body: 'You only see how many she keeps. Nobody’s tickets are shown until the end.',
			completeWhen: after(2)
		},
		{
			id: 'turn',
			kind: 'explain',
			title: 'One thing each turn',
			body: 'On your turn you take cards, build a route, build a station, or draw more tickets. All of it is in this one place.',
			target: 'turn'
		},
		{
			id: 'take-blue',
			kind: 'action',
			title: 'Take the blue card',
			body: 'You build with cards of one colour. Taking cards means two of them, from this row or from the deck.',
			target: 'row:0',
			guard: {
				allowAction: (a) => a.type === 'takeRow' && a.slot === 0,
				nudge: 'Take the blue card from the row.'
			},
			completeWhen: after(3)
		},
		{
			id: 'take-deck',
			kind: 'action',
			title: 'Now one from the deck',
			body: 'The second card can be one you can’t see. The others won’t know what you got.',
			target: 'deck',
			guard: {
				allowAction: (a) => a.type === 'takeDeck',
				nudge: 'Take your second card from the deck.'
			},
			completeWhen: after(4)
		},
		{
			id: 'ada-draws',
			kind: 'observe',
			title: 'Ada takes cards',
			body: 'Her card counts are up here, next to the trains she has left.',
			target: 'rival:1',
			completeWhen: after(6)
		},
		{
			id: 'build-green',
			kind: 'action',
			title: 'Build Frankfurt – Essen',
			body: 'It has two green spaces, so it costs two green cards. Press Route, tap the route, then pay.',
			badge: '2 trains = 2 points',
			target: buildAt(FRANKFURT_ESSEN),
			guard: claims(FRANKFURT_ESSEN, 'Build Frankfurt – Essen with your two green cards.'),
			completeWhen: after(7)
		},
		{
			id: 'ada-builds',
			kind: 'observe',
			title: 'Ada builds as well',
			body: 'Sofia – Constantinople is hers now, and nobody else can build it. You needed that one. We’ll get round it.',
			completeWhen: after(8)
		},
		{
			id: 'build-ferry',
			kind: 'action',
			title: 'Take the ferry to København',
			body: 'Grey routes take any one colour. This one crosses the sea: the locomotive on it means one card must be a locomotive. Pay it with two blue.',
			badge: 'A locomotive is any colour',
			target: buildAt(ESSEN_KOBENHAVN),
			guard: claims(ESSEN_KOBENHAVN, 'Build Essen – København, the ferry north.'),
			completeWhen: after(9)
		},
		{
			id: 'first-done',
			kind: 'explain',
			title: 'Your first ticket is done',
			body: 'Frankfurt and København are joined, so its 5 points are safe. Longer routes also pay more for each train: 3 trains score 4, 6 score 15.',
			target: 'tickets'
		},
		{
			id: 'ada-draws-2',
			kind: 'observe',
			title: 'Ada’s turn',
			body: 'She takes two more cards.',
			completeWhen: after(11)
		},
		{
			id: 'take-red',
			kind: 'action',
			title: 'Collect red cards',
			body: 'Sofia – Smyrna is next. Take the red card from the row, then one from the deck.',
			target: ({ ply }) => (ply < 12 ? 'row:1' : 'deck'),
			guard: {
				allowAction: (a) => (a.type === 'takeRow' ? a.slot === 1 : a.type === 'takeDeck'),
				nudge: 'Take the red card, then one from the deck.'
			},
			completeWhen: (c) => c.ply >= 13 && mine(c, 'red') === 3
		},
		{
			id: 'ada-draws-3',
			kind: 'observe',
			title: 'Ada’s turn',
			body: 'Two more cards for her.',
			completeWhen: after(15)
		},
		{
			id: 'dig',
			kind: 'action',
			title: 'Dig the tunnel to Smyrna',
			body: 'The toothed edge marks a tunnel. Pay two red cards, then three cards are turned up: each red card or locomotive among them costs you one more.',
			badge: 'Keep a spare card',
			target: buildAt(SMYRNA_CONSTANTINOPLE),
			guard: claims(SMYRNA_CONSTANTINOPLE, 'Build Smyrna – Constantinople, the tunnel.'),
			completeWhen: after(16)
		},
		{
			id: 'dig-more',
			kind: 'action',
			title: 'One red card turned up',
			body: 'So the tunnel costs one more. Pay it with your spare red. Without one you would take your cards back and lose the turn.',
			target: 'pay-now',
			guard: {
				allowAction: (a) => a.type === 'payTunnel',
				nudge: 'Pay one more red card to finish the tunnel.'
			},
			completeWhen: after(17)
		},
		{
			id: 'ada-draws-4',
			kind: 'observe',
			title: 'Ada’s turn',
			body: 'Watch the row: a locomotive is waiting in it.',
			completeWhen: after(19)
		},
		{
			id: 'take-loco',
			kind: 'action',
			title: 'Take the locomotive',
			body: 'It stands for any colour, so a face-up one is your whole turn: you don’t get a second card.',
			target: 'row:1',
			guard: {
				allowAction: (a) => a.type === 'takeRow' && a.slot === 1,
				nudge: 'Take the locomotive from the row.'
			},
			completeWhen: after(20)
		},
		{
			id: 'ada-draws-5',
			kind: 'observe',
			title: 'Ada’s turn',
			body: 'She is saving up for something.',
			completeWhen: after(22)
		},
		{
			id: 'station',
			kind: 'action',
			title: 'Borrow Ada’s route',
			body: 'A station in Sofia lets you use one of her routes from there for your tickets. Your first station costs one card, the next two, the last three.',
			badge: 'Each unused station: +4',
			target: ({ draft }) =>
				draft?.city === SOFIA ? 'pay-now' : draft?.mode === 'station' ? `city:${SOFIA}` : 'station',
			guard: {
				allowAction: (a) => a.type === 'build' && a.city === SOFIA,
				nudge: 'Build your station in Sofia.'
			},
			completeWhen: after(23)
		},
		{
			id: 'second-done',
			kind: 'explain',
			title: 'Both tickets done',
			body: 'Sofia – Smyrna is joined over Ada’s trains. The route is still hers, and so are its points.',
			target: 'tickets'
		},
		{
			id: 'end',
			kind: 'explain',
			title: 'How it ends',
			body: 'When someone has 2 trains or fewer left, everyone gets one last turn. Then tickets count, each station you kept is worth 4, and the longest unbroken line earns 10.',
			badge: 'Most points wins',
			target: 'my-mat',
			nextLabel: 'Finish'
		}
	],
	goals: [],
	learned: [
		'Take two cards a turn; a face-up locomotive is the whole turn.',
		'A route costs as many cards of its colour as it has spaces. Grey takes any one colour.',
		'Ferries need locomotives. Tunnels can cost up to three cards more.',
		'A station borrows one rival route for your tickets.',
		'An unfinished ticket costs you its points, so keep what you can join.'
	]
};
