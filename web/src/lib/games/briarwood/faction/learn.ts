/**
 * The Learn face of a faction's card (M16 `FlipCard`): how it plays and scores, what it has in the
 * box and how it sets up, in plain words from `crates/games/briarwood/RULES.md` (R5–R9). The Play
 * face is the live board (`faction.ts` guide, tracks). The expansions' from `RIVERFOLK.md` (RV9.7,
 * RV10, RV11) and `UNDERWORLD.md` (UW10, UW11).
 */
import type { Faction } from '#lib/engine/briarwood.js';
import { DENS, UNREST, WARRIORS } from '../data.js';

export interface Piece {
	label: string;
	count: number;
	/** A pixel sprite in `/art/briarwood/svg/` (`index.json`), drawn in the seat's colour. */
	art?: string;
}
export interface Learn {
	/** How it plays, a few sentences. */
	play: string[];
	/** Where its points come from. */
	scores: string[];
	pieces: Piece[];
	/** Its setup, in order (R6.3, R7.3, R8.3, R9.3). */
	setup: string[];
}

export const LEARN: Partial<Record<Faction, Learn>> = {
	marquise: {
		play: [
			'The cats hold the woods at the start: a warrior in nearly every glade. They build to score.',
			'Mills make timber at Dawn; timber pays for mills, workshops and lodges, each one scoring the next space on its track.',
			'Their warriors are many but they must protect a spread-out empire: losing buildings slows everything.'
		],
		scores: [
			'Building: the points on each track’s next space.',
			'Crafting items with workshops.',
			'Removing enemy buildings and tokens (1 each).'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.marquise, art: 'cat' },
			{ label: 'mills', count: 6, art: 'sawmill' },
			{ label: 'workshops', count: 6, art: 'workshop' },
			{ label: 'lodges', count: 6, art: 'lodge' },
			{ label: 'timber', count: 8, art: 'timber' },
			{ label: 'dam', count: 1, art: 'dam' }
		],
		setup: [
			'Put the dam in any corner glade: your starting glade.',
			'One warrior in every glade except the corner diagonally opposite the dam.',
			'One mill, one workshop and one lodge in the dam’s glade and the glades next to it, in any combination.',
			'The other buildings wait on their tracks.'
		]
	},
	eyrie: {
		play: [
			'The eagles score every Dusk for their eyries on the board: the more eyries, the more points.',
			'Each Dawn they add one or two cards to the Edict, and each Day they must carry out every card in it, left to right.',
			'An Edict that can’t be carried out brings disgrace: points lost, the Edict cleared and a new lord.'
		],
		scores: [
			'Every Dusk: the eyrie track’s last uncovered space.',
			'Crafting: always 1 point an item (scorn for coin), unless the Architect rules.',
			'Removing enemy buildings and tokens (1 each).'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.eyrie, art: 'eagle' },
			{ label: 'eyries', count: 7, art: 'roost' },
			{ label: 'lords', count: 4 },
			{ label: 'Stewards', count: 2 }
		],
		setup: [
			'One eyrie and six warriors in a corner glade that isn’t another player’s, diagonally opposite one if possible.',
			'Choose one of the four lords; the others lie face up.',
			'Tuck the two Stewards into the Edict columns your lord names.'
		]
	},
	alliance: {
		play: [
			'The hedgehogs start with nothing on the board. They spread unrest, glade by glade, paid for with supporters.',
			'Supporters are face-down cards only the Alliance sees; when others move into unrest they hand one over (outcry).',
			'An uprising in a restless glade wipes out every enemy piece there and plants a den, which trains captains.'
		],
		scores: [
			'Spreading unrest: the points on the unrest track’s next space.',
			'Crafting items with unrest.',
			'Removing enemy buildings and tokens (1 each).'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.alliance, art: 'hedgehog' },
			{ label: 'dens', count: DENS, art: 'den' },
			{ label: 'unrest', count: UNREST, art: 'unrest' }
		],
		setup: [
			'Ten warriors in supply; none on the board.',
			'Three dens, one of each suit, in the den box.',
			'Ten unrest on the unrest track.',
			'Draw three cards face down as your supporters.'
		]
	},
	vagabond: {
		play: [
			'One otter wandering the woods. He rules nothing and can’t be removed; he acts by exhausting his items.',
			'He helps or hurts the others: aiding a faction makes friends, fighting it makes it hostile.',
			'Ruins hide items to explore for; quests reward the right items in the right glades.'
		],
		scores: [
			'Aiding a faction, more as you grow friendly.',
			'Removing pieces of factions hostile to you.',
			'Quests (or two cards instead), exploring ruins, crafting.'
		],
		pieces: [
			{ label: 'pawn', count: 1, art: 'otter' },
			{ label: 'ruins to explore', count: 4, art: 'ruin' },
			{ label: 'characters', count: 3 },
			{ label: 'quests', count: 15 },
			{ label: 'relationship markers', count: 3 }
		],
		setup: [
			'Choose a character: Pickpocket, Mender or Warden.',
			'Put your pawn in any forest.',
			'Shuffle the quests and deal three face up.',
			'A bag, boots, a hammer and a sword go under the four ruins, unseen.',
			'Take your character’s starting items face up.',
			'Every other faction starts Wary of you.'
		]
	},
	cult: {
		play: [
			'The lizards rule every glade where they have a garden, whoever has more warriors there.',
			'Each Day they reveal cards for rituals: build a garden, recruit, or spend a card to score. Revealed cards come back at Dusk.',
			'Cards spent go to the Lost Souls; the suit most often lost becomes the Outcast, where acolytes work conspiracies.'
		],
		scores: [
			'Score ritual: spend a card for the points above its suit’s last empty garden space.',
			'Crafting with gardens of the Outcast suit.',
			'Removing enemy buildings and tokens (1 each).'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.cult, art: 'lizard' },
			{ label: 'gardens (5 a suit)', count: 15, art: 'garden' },
			{ label: 'outcast marker', count: 1 }
		],
		setup: [
			'Four warriors and a garden of its suit in a corner glade nobody else started in, opposite one if possible.',
			'One warrior in each glade next to it.',
			'Put the outcast marker on any suit.',
			'The other fourteen gardens wait on their tracks.'
		]
	},
	company: {
		play: [
			'The otter traders sell services: at the start of each other player’s turn, they may buy a card, boats or mercenaries, paying in warriors.',
			'Those warriors become funds; each Day the Company commits or spends funds to move, battle, draw, recruit and set up trade posts.',
			'Their hand is face up, and rivers are paths for them.'
		],
		scores: [
			'Dividends every Dawn: a point per two funds, once a trade post is out.',
			'Each trade post as it is set up.',
			'Crafting by committing funds to trade posts’ suits.'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.company, art: 'trader' },
			{ label: 'trade posts (3 a suit)', count: 9, art: 'trade' },
			{ label: 'service markers', count: 3 }
		],
		setup: [
			'Four warriors in glades by a river.',
			'Three warriors in Payments.',
			'The nine trade posts on their tracks.',
			'Set a price on each service: hand card, riverboats, mercenaries.'
		]
	},
	corvid: {
		play: [
			'The crows hide plots in the glades, face down: bombs, snares, extortions and raids. Only they know which is which.',
			'Flipping a plot face up scores for every face-up plot on the map, then springs it.',
			'Anyone with pieces there may guess a face-down plot by showing a matching card: right, it is gone; wrong, the crows take the card.'
		],
		scores: [
			'Flipping plots: a point per face-up plot on the map.',
			'Crafting with plot tokens.',
			'Removing enemy buildings and tokens (1 each).'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.corvid, art: 'crow' },
			{ label: 'bombs', count: 2, art: 'plot' },
			{ label: 'snares', count: 2 },
			{ label: 'extortions', count: 2 },
			{ label: 'raids', count: 2 }
		],
		setup: [
			'One warrior in a glade of each suit.',
			'The eight plots, unseen, in your supply.',
			'You move whoever rules the glades (Nimble).'
		]
	},
	duchy: {
		play: [
			'The moles start underground: the Burrow, joined by tunnels to the glades above.',
			'They build citadels and markets, then sway ministers, each adding an action every Day.',
			'Losing a building costs them their best minister and a card.'
		],
		scores: [
			'Swaying ministers: 1, 2 or 3 points by rank.',
			'Ministers who score: Banker, Earl of Stone, Baron of Dirt, Duchess of Mud.',
			'Crafting with citadels and markets.'
		],
		pieces: [
			{ label: 'warriors', count: WARRIORS.duchy, art: 'mole' },
			{ label: 'citadels', count: 3, art: 'citadel' },
			{ label: 'markets', count: 3, art: 'market' },
			{ label: 'tunnels', count: 3, art: 'tunnel' },
			{ label: 'ministers', count: 9 }
		],
		setup: [
			'Two warriors and a tunnel in a corner glade nobody else started in, opposite one if possible.',
			'Two warriors in each glade next to it.',
			'Citadels and markets on their tracks, the nine ministers unswayed.'
		]
	},
	vagabond2: {
		play: [
			'A second otter on the road, with the same rules as the first: no rule, no removal, items to exhaust.',
			'Two Vagabonds share the three quests; each ruin hides two items, and an explorer takes one he lacks.',
			'Each picks a different character, the Riverfolk ones included.'
		],
		scores: [
			'Aiding a faction, more as you grow friendly.',
			'Removing pieces of factions hostile to you.',
			'Quests (or two cards instead), exploring ruins, crafting.'
		],
		pieces: [
			{ label: 'pawn', count: 1, art: 'otter' },
			{ label: 'ruins to explore', count: 4, art: 'ruin' },
			{ label: 'characters', count: 6 },
			{ label: 'relationship markers', count: 3 }
		],
		setup: [
			'The first Vagabond sets up first.',
			'Choose a character the other hasn’t: Pickpocket, Mender, Warden, Vagrant, Arbiter or Scoundrel.',
			'Put your pawn in any forest; take your character’s items face up.'
		]
	}
};
