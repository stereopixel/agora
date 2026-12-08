/**
 * A seat's faction, in the table's words: what it is after, its own rules, and its turn phase by
 * phase, with the numbers that hold right now (RULES.md R6 to R9). Pure.
 */
import type { Faction, PublicView, Stage } from '#lib/engine/briarwood.js';
import {
	CHARACTER,
	FACTION_NAME,
	ITEM_LIMIT,
	RULES,
	TRACK,
	UNREST,
	WARRIORS,
	duskDraws
} from './data.js';
import { track } from './model.js';

export type PhaseId = 'dawn' | 'day' | 'dusk';

export interface Line {
	name: string;
	text: string;
}
export interface Step {
	title: string;
	text: string;
	/** Actions chosen within the step. */
	actions?: Line[];
}
export interface Guide {
	faction: Faction;
	name: string;
	/** The animal and how it plays, in a sentence. */
	goal: string;
	traits: Line[];
	phases: { id: PhaseId; name: string; steps: Step[] }[];
	/** The phase being played, on the board of the player whose turn it is. */
	now: PhaseId | null;
}

export function phaseOf(stage: Stage): PhaseId {
	return stage.type.startsWith('dawn') ? 'dawn' : stage.type.startsWith('day') ? 'day' : 'dusk';
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const draw = (n: number) => `Draw ${count(n, 'card')}, then discard down to ${RULES.handLimit}.`;

type Turn = [Step[], Step[], Step[]];
interface Words {
	goal: string;
	traits: Line[];
	turn: Turn;
}

function marquise(pub: PublicView): Words {
	const s = pub.marquise!;
	return {
		goal: 'Cats who build and log: they score by putting up mills, workshops and lodges, paid for in timber.',
		traits: [
			{
				name: 'The dam',
				text: 'Only you may place pieces in the dam’s glade. Others may still move in. Once removed, it never returns.'
			},
			{
				name: 'Mending',
				text: 'When your warriors are removed, you may spend a card matching that glade to send them to the dam instead.'
			},
			{ name: 'Crafting', text: 'You craft by day with your workshops.' }
		],
		turn: [
			[
				{
					title: 'Timber',
					text: `One timber in each glade with a mill (${count(s.built[0], 'mill')} now).`
				}
			],
			[
				{ title: 'Craft', text: 'Craft cards using workshops in matching glades.' },
				{
					title: 'Three actions',
					text: 'In any order, plus one more for each Bird card you spend.',
					actions: [
						{ name: 'Battle', text: 'Fight in a glade where you have warriors.' },
						{ name: 'March', text: 'Make up to two moves.' },
						{ name: 'Recruit', text: 'One warrior at each lodge. Once a turn.' },
						{
							name: 'Build',
							text: 'In a glade you rule, paying timber from it or glades connected through ones you rule. Scores the points on that building’s next empty space.'
						},
						{
							name: 'Overtime',
							text: 'Spend a card matching a mill’s glade to put one timber there.'
						}
					]
				}
			],
			[{ title: 'Draw', text: draw(duskDraws(s.built[2], RULES.lodgeDraws)) }]
		]
	};
}

function eyrie(pub: PublicView): Words {
	const s = pub.eyrie!;
	const points = s.eyries ? RULES.eyriePoints[s.eyries - 1] : 0;
	return {
		goal: 'Eagles of an old house: they score every Dusk for their eyries, but must carry out a growing Edict or fall into disgrace.',
		traits: [
			{
				name: 'Old right',
				text: 'You rule a glade where you tie for most warriors and buildings.'
			},
			{
				name: 'Scorn for coin',
				text: 'Crafting an item scores 1 point, whatever the card says (the Architect ignores this).'
			},
			{
				name: 'Disgrace',
				text: 'If you can’t carry out an Edict card: lose 1 point per Bird card in it, discard all but the Stewards, take a new lord, and Day ends.'
			},
			{ name: 'Crafting', text: 'You craft by day, before the Edict, with your eyries.' }
		],
		turn: [
			[
				{ title: 'If your hand is empty', text: 'Draw one card.' },
				{
					title: 'Add to the Edict',
					text: 'Add one or two cards to its columns. At most one may be a Bird card.'
				},
				{
					title: 'New eyrie',
					text: 'With no eyrie out, place one and three warriors where the fewest warriors are.'
				}
			],
			[
				{ title: 'Craft', text: 'Craft cards using eyries in matching glades.' },
				{
					title: 'Carry out the Edict',
					text: 'Left column first; one action for each card, in a glade of its suit.',
					actions: [
						{ name: 'Recruit', text: 'A warrior at an eyrie.' },
						{ name: 'Move', text: 'Move out of the glade.' },
						{ name: 'Battle', text: 'Fight there.' },
						{ name: 'Build', text: 'An eyrie in a glade you rule that has none.' }
					]
				}
			],
			[
				{
					title: 'Score',
					text: `${count(points, 'point')} for ${count(s.eyries, 'eyrie')} on the board.`
				},
				{ title: 'Draw', text: draw(duskDraws(s.eyries, RULES.eyrieDraws)) }
			]
		]
	};
}

function alliance(pub: PublicView): Words {
	const s = pub.alliance!;
	const dens = 3 - s.dens.length;
	return {
		goal: 'Hedgehogs stirring in secret: they score by spreading unrest, then rise up and raise dens that train captains.',
		traits: [
			{
				name: 'Outcry',
				text: 'Anyone who removes your unrest, or moves warriors into it, must give you a matching card as a supporter.'
			},
			{
				name: 'Hedge fighting',
				text: 'Defending, you deal the higher die and the attacker the lower.'
			},
			{
				name: 'Supporters',
				text: 'Cards held face down and spent for their suit. With no den out you hold five at most.'
			},
			{
				name: 'Losing a den',
				text: 'Discard the supporters of its suit and lose half your captains.'
			}
		],
		turn: [
			[
				{
					title: 'Uprising',
					text: 'Any number: spend two matching supporters in a restless glade to clear every enemy there and raise a den.'
				},
				{
					title: 'Stir unrest',
					text: 'Any number: spend supporters to put unrest next to unrest. One more where an enemy has three warriors. It scores.'
				}
			],
			[
				{
					title: 'Any number of actions',
					text: 'In any order.',
					actions: [
						{ name: 'Craft', text: 'Using unrest in matching glades.' },
						{ name: 'Rally', text: 'Add a card from your hand to the supporters.' },
						{ name: 'Drill', text: 'Spend a card matching a den to train a captain.' }
					]
				}
			],
			[
				{
					title: 'Night raids',
					text: `One for each captain (${s.captains} now).`,
					actions: [
						{ name: 'Move', text: 'One move.' },
						{ name: 'Battle', text: 'One battle.' },
						{ name: 'Recruit', text: 'A warrior at a den.' },
						{ name: 'Organise', text: 'Swap a warrior in a calm glade for unrest. It scores.' }
					]
				},
				{ title: 'Draw', text: draw(1 + dens) }
			]
		]
	};
}

function vagabond2(pub: PublicView): Words {
	return vagabond({ ...pub, vagabond: pub.vagabond2 });
}

function cult(pub: PublicView): Words {
	const s = pub.cult!;
	return {
		goal: 'Lizards who garden and plot: they score by revealing cards for rituals, and fight where the Outcast suit is.',
		traits: [
			{
				name: 'Lost Souls',
				text: 'Every card spent or discarded joins a pile. At Dawn its most common suit becomes the Outcast, or turns Hated if it already was.'
			},
			{
				name: 'Pilgrims',
				text: 'You rule every glade where you have a garden.'
			},
			{
				name: 'Revenge',
				text: `A warrior lost defending becomes an acolyte (${count(s.acolytes, 'acolyte')} now).`
			},
			{ name: 'Fear of the Faithful', text: 'Lose a garden and you discard a card at random.' },
			{ name: 'Hatred of Birds', text: 'Bird cards are not wild for your rituals.' }
		],
		turn: [
			[
				{
					title: 'Adjust the Outcast',
					text: 'The commonest suit among the Lost Souls, ignoring Birds.'
				},
				{
					title: 'Conspiracies',
					text: `Spend acolytes in Outcast glades${s.hated ? ' (Hated: each costs one less)' : ''}, in any order.`,
					actions: [
						{
							name: 'Crusade',
							text: '2: battle in an Outcast glade, or move out of one and battle where you land.'
						},
						{ name: 'Convert', text: '2: swap an enemy warrior there for yours.' },
						{ name: 'Sanctify', text: '3: swap an enemy building there for a garden.' }
					]
				}
			],
			[
				{
					title: 'Reveal cards',
					text: 'Each revealed card allows one ritual, and can do nothing else this Day.',
					actions: [
						{
							name: 'Garden',
							text: 'In a glade you rule matching the card: a garden of that glade’s suit.'
						},
						{ name: 'Recruit', text: 'A warrior in a glade matching the card.' },
						{
							name: 'Score',
							text: 'Spend the card for the points of your gardens of its suit. Once a suit a turn.'
						},
						{ name: 'Sacrifice', text: 'A Bird card: a warrior to the acolytes.' }
					]
				}
			],
			[
				{ title: 'Return the cards', text: 'Revealed cards not spent go back to your hand.' },
				{ title: 'Craft', text: 'By gardens of the suits the card costs.' },
				{
					title: 'Draw',
					text: draw(
						1 + (s.gardens[0] > 1 ? 1 : 0) + (s.gardens[1] > 1 ? 1 : 0) + (s.gardens[2] > 1 ? 1 : 0)
					)
				}
			]
		]
	};
}

function company(pub: PublicView): Words {
	const s = pub.company!;
	return {
		goal: 'Otters who trade: they sell services to the table and score from trade posts on the rivers.',
		traits: [
			{ name: 'Swimmers', text: 'Rivers are paths for your warriors.' },
			{ name: 'Public hand', text: 'Your hand is face up for everyone.' },
			{
				name: 'Funds',
				text: `Your warriors in the Funds box pay for every deed (${s.funds.reduce((a, b) => a + b, 0)} now).`
			},
			{
				name: 'Trade Disruption',
				text: 'A trade post removed takes half your funds with it, and is gone for good.'
			}
		],
		turn: [
			[
				{ title: 'Protectionism', text: 'If Payments is empty, put two warriors there.' },
				{ title: 'Dividends', text: 'One point per two funds, if a trade post is on the map.' },
				{ title: 'Restock', text: 'Every warrior of your board moves to Funds.' }
			],
			[
				{
					title: 'Spend or commit funds',
					text: 'Any number, in any order.',
					actions: [
						{ name: 'Move', text: 'Commit a fund.' },
						{ name: 'Battle', text: 'Commit a fund.' },
						{
							name: 'Craft',
							text: 'Commit funds on the trade post tracks; or Export for a warrior.'
						},
						{ name: 'Draw', text: 'Commit a fund.' },
						{ name: 'Recruit', text: 'Spend a fund: a warrior at a river.' },
						{
							name: 'Trade post',
							text: 'Spend two funds of the glade’s ruler: a post and a warrior.'
						}
					]
				}
			],
			[
				{ title: 'Discard', text: `Down to ${RULES.handLimit}.` },
				{ title: 'Prices', text: 'Set each service to 1, 2, 3 or 4.' }
			]
		]
	};
}

function vagabond(pub: PublicView): Words {
	const s = pub.vagabond!;
	const c = s.character ? CHARACTER[s.character] : null;
	const refresh = 3 + 2 * track(s.items, 'kettle');
	return {
		goal: 'A lone otter who scores by befriending factions, fighting those who turn hostile, and completing quests.',
		traits: [
			{ name: 'Nimble', text: 'You move whoever rules.' },
			{
				name: 'Lone wanderer',
				text: 'Your pawn is no warrior and can’t be removed; hits damage your items. With no sound sword you are defenceless.'
			},
			{
				name: 'Friends and foes',
				text: 'Aid a faction to warm to you (1, then 2, then 3 Aids a turn). Allies move and fight with you. Remove a warrior and its faction turns Hostile.'
			},
			{
				name: 'Items',
				text: `Kettles, coins and bags fill tracks of ${TRACK}. You keep ${ITEM_LIMIT} items, plus two per bag.`
			}
		],
		turn: [
			[
				{
					title: 'Refresh',
					text: `Turn up ${refresh} items (two per kettle on its track, then three).`
				},
				{ title: 'Slink', text: 'You may slip to a next-door glade or forest, free.' }
			],
			[
				{
					title: 'Exhaust items to act',
					text: 'Any number, in any order.',
					actions: [
						{ name: 'Move', text: 'Boots. One more into hostile ground.' },
						{ name: 'Battle', text: 'A sword.' },
						{ name: 'Explore', text: 'A torch: take the item from a ruin and score 1.' },
						{
							name: 'Aid',
							text: 'Any item: give a matching card to a faction there; you may take one of its items.'
						},
						{ name: 'Quest', text: 'The two items a quest names: score, or draw two cards.' },
						{ name: 'Strike', text: 'A crossbow: remove an enemy piece, warriors first.' },
						{ name: 'Repair', text: 'A hammer: mend a damaged item.' },
						{ name: 'Craft', text: 'A hammer per cost icon, in a glade matching them all.' },
						...(c ? [{ name: c.special, text: c.text }] : [])
					]
				}
			],
			[
				{ title: 'Rest', text: 'In a forest, repair every damaged item.' },
				{ title: 'Draw', text: draw(1 + track(s.items, 'coins')) },
				{
					title: 'Item limit',
					text: `Drop items over ${ITEM_LIMIT} plus two per bag on its track.`
				}
			]
		]
	};
}

function duchy(pub: PublicView): Words {
	const s = pub.duchy!;
	return {
		goal: 'Moles who dig: they sway ministers for points and for actions, and grow by tunnels, citadels and markets.',
		traits: [
			{
				name: 'The Burrow',
				text: 'A glade beside the map that you always rule. Only you may enter it, from a glade with a tunnel.'
			},
			{
				name: 'Price of Failure',
				text: `Lose buildings and your highest swayed minister goes home, its crown with it, and you discard a random card. ${count(s.swayed.length, 'minister')} swayed now.`
			},
			{
				name: 'Tunnels',
				text: `${s.tunnels} in your supply. A fourth takes one off the map.`
			}
		],
		turn: [
			[
				{
					title: 'Dig deeper',
					text: 'One warrior in the Burrow, plus one per citadel icon showing.'
				}
			],
			[
				{
					title: 'Assembly',
					text: 'Two of these.',
					actions: [
						{
							name: 'Build',
							text: 'Reveal a card: a citadel or market in a matching glade you rule.'
						},
						{ name: 'Recruit', text: 'A warrior in the Burrow.' },
						{ name: 'Move', text: 'A move; tunnels join the Burrow.' },
						{ name: 'Battle', text: 'A battle.' },
						{
							name: 'Dig',
							text: 'A card for a tunnel in a matching glade, then up to four warriors from the Burrow.'
						}
					]
				},
				{ title: 'Parliament', text: 'Each swayed minister acts once, in any order.' },
				{
					title: 'Sway',
					text: 'Once: reveal 2, 3 or 4 cards (squire, noble, lord), each with a glade of its suit where you have a piece. Score the crown.'
				}
			],
			[
				{ title: 'Return', text: 'Revealed Birds are discarded; the rest go back to your hand.' },
				{ title: 'Craft', text: 'With citadels and markets.' },
				{ title: 'Draw', text: `One, and one per market on the map. Down to ${RULES.handLimit}.` }
			]
		]
	};
}

function corvid(pub: PublicView): Words {
	const s = pub.corvid!;
	return {
		goal: 'Crows who plot: every plot you flip scores a point for each face-up plot on the map.',
		traits: [
			{
				name: 'Plots',
				text: `Two each of bomb, snare, extortion and raid, face down; only you know which. ${s.warriors} warriors in supply, ${pub.plotSupply} plots.`
			},
			{ name: 'Nimble', text: 'You move whoever rules.' },
			{
				name: 'Embedded Agents',
				text: 'Defending in a glade with a face-down plot you deal an extra hit.'
			},
			{
				name: 'Exposure',
				text: 'An enemy with a piece by a face-down plot may show a matching card and guess it: right removes it for a point; wrong gives you the card.'
			}
		],
		turn: [
			[
				{ title: 'Craft', text: 'With plot tokens, face up or down.' },
				{ title: 'Flip', text: 'Plots in glades with your warriors: a point per face-up plot.' },
				{ title: 'Recruit', text: 'Once: a card for a warrior in each glade of its suit.' }
			],
			[
				{
					title: 'Up to three',
					text: 'In any order.',
					actions: [
						{ name: 'Move', text: 'A move.' },
						{
							name: 'Plot',
							text: 'Remove a warrior (and one more per plot placed this turn) from a glade with no plot: a plot there.'
						},
						{ name: 'Battle', text: 'A battle.' },
						{ name: 'Trick', text: 'Swap two plots, both face up or both face down.' }
					]
				}
			],
			[
				{ title: 'Exert', text: 'Instead of drawing, take one Day action.' },
				{
					title: 'Draw',
					text: `One, and one per face-up extortion. Down to ${RULES.handLimit}.`
				}
			]
		]
	};
}

const WORDS = { marquise, eyrie, alliance, cult, company, corvid, duchy, vagabond, vagabond2 };

const UNSET_VAGABOND = {
	character: null,
	place: null,
	items: [],
	standing: ['wary', 'wary', 'wary'],
	aided: [0, 0, 0],
	coalition: null,
	scorched: [],
	shunned: [],
	quests: [],
	done: [],
	questDeck: 0,
	partners: []
} as const satisfies NonNullable<PublicView['vagabond']>;

/** A faction's pieces before it has set up (R5.0), so its board can be read from the pick on. */
const BOXED: { [F in Faction]: NonNullable<PublicView[F]> } = {
	marquise: { warriors: WARRIORS.marquise, timber: 8, built: [0, 0, 0], dam: null, toPlace: [] },
	eyrie: {
		warriors: WARRIORS.eyrie,
		eyries: 0,
		lord: null,
		spent: [],
		stewards: [],
		start: null
	},
	alliance: {
		warriors: WARRIORS.alliance,
		unrest: UNREST,
		captains: 0,
		supporters: 0,
		dens: ['fox', 'rabbit', 'mouse']
	},
	cult: {
		warriors: WARRIORS.cult,
		acolytes: 0,
		outcast: null,
		hated: false,
		start: null,
		used: [],
		scored: [],
		fear: 0,
		lostSouls: [],
		revealed: [],
		gardens: [0, 0, 0]
	},
	company: {
		warriors: WARRIORS.company,
		payments: [0, 0, 0, 0, 0, 0, 0, 0, 0],
		funds: [0, 0, 0, 0, 0, 0, 0, 0, 0],
		committed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
		tracks: [
			[0, 0, 0, 0, 0, 0, 0, 0, 0],
			[0, 0, 0, 0, 0, 0, 0, 0, 0],
			[0, 0, 0, 0, 0, 0, 0, 0, 0]
		],
		posts: [3, 3, 3],
		prices: [1, 1, 1],
		placed: false,
		bought: 0,
		boats: false,
		hired: false
	},
	corvid: {
		warriors: WARRIORS.corvid,
		placed: 0,
		mustered: false,
		exerted: false,
		dead: [],
		reshuffle: false,
		extort: []
	},
	duchy: {
		warriors: WARRIORS.duchy,
		citadels: 3,
		markets: 3,
		tunnels: 3,
		unswayed: [
			'foremole',
			'captain',
			'marshal',
			'brigadier',
			'banker',
			'mayor',
			'duchessOfMud',
			'baronOfDirt',
			'earlOfStone'
		],
		swayed: [],
		crowns: [3, 3, 3],
		start: null,
		step: 0,
		assembly: 0,
		used: [],
		brigade: [0, false],
		swayedNow: false,
		price: 0
	},
	vagabond: UNSET_VAGABOND,
	vagabond2: UNSET_VAGABOND
};

/** The view with a seat's faction filled in from its box if it hasn't set up yet. */
export function withBox(pub: PublicView, seat: number): PublicView {
	const faction = pub.players[seat]?.faction;
	return !faction || pub[faction] ? pub : { ...pub, [faction]: BOXED[faction] };
}

export function guideFor(view: PublicView, seat: number): Guide | null {
	const faction = view.players[seat]?.faction;
	if (!faction) return null;
	const pub = withBox(view, seat);
	const { goal, traits, turn } = WORDS[faction](pub);
	const names = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk' };
	return {
		faction,
		name: FACTION_NAME[faction],
		goal,
		traits,
		phases: (['dawn', 'day', 'dusk'] as const).map((id, i) => ({
			id,
			name: names[id],
			steps: turn[i]
		})),
		now: pub.phase.type === 'playing' && pub.turn?.seat === seat ? phaseOf(pub.turn.stage) : null
	};
}
