/**
 * Achievements: original milestones per game, plus a few earned across games. Each one names
 * the title it unlocks. Per-game ones are judged by the game's engine at the end of a finished
 * game, from the log every seat holds (so a seat can't earn one the table didn't see); the
 * cross-game ones come from this browser's own history. Other players see the ones a player
 * pins, as a claim this browser made: there is no server to vouch for them.
 */
import type { GameId } from '#lib/engine/index.js';
import type { IconName } from '#lib/design/Icon.svelte';

export interface Achievement {
	id: string;
	/** The game it belongs to, or null for one earned across games. */
	game: GameId | null;
	/** The expansion it's earned in (`GAMES[game].expansions`); absent: the base game. */
	expansion?: string;
	name: string;
	/** How to earn it. */
	how: string;
	icon: IconName;
}

export const ACHIEVEMENTS: Achievement[] = [
	{
		id: 'briarwood.win',
		game: 'briarwood',
		name: 'Master of the Woods',
		how: 'Win a game of Briarwood.',
		icon: 'trophy'
	},
	{
		id: 'briarwood.dominion',
		game: 'briarwood',
		name: 'Dominion',
		how: 'Win a game of Briarwood with a dominance card.',
		icon: 'crown'
	},
	{
		id: 'briarwood.industry',
		game: 'briarwood',
		name: 'Full Steam',
		how: 'End a game as the Marquise de Cat with all six of one building.',
		icon: 'coins'
	},
	{
		id: 'briarwood.rookery',
		game: 'briarwood',
		name: 'Rookery',
		how: 'End a game as the Eyrie Dynasties with five or more eyries.',
		icon: 'star'
	},
	{
		id: 'briarwood.groundswell',
		game: 'briarwood',
		name: 'Groundswell',
		how: 'End a game as the Woodland Alliance with seven or more unrest on the board.',
		icon: 'spark'
	},
	{
		id: 'briarwood.wayfarer',
		game: 'briarwood',
		name: 'Wayfarer',
		how: 'End a game as the Vagabond with four or more quests done.',
		icon: 'moon'
	},
	{
		id: 'driftwake.win',
		game: 'driftwake',
		name: 'Name on Every Base',
		how: 'Win a game of Driftwake.',
		icon: 'trophy'
	},
	{
		id: 'driftwake.legend',
		game: 'driftwake',
		name: 'Legend of the Drift',
		how: 'Score 250 or more in a solo game of Driftwake.',
		icon: 'crown'
	},
	{
		id: 'driftwake.ambitious',
		game: 'driftwake',
		name: 'Ambitious',
		how: 'End a game of Driftwake with three or more objectives claimed.',
		icon: 'star'
	},
	{
		id: 'driftwake.grand-fleet',
		game: 'driftwake',
		name: 'Grand Fleet',
		how: 'Claim the Grand Fleet objective in Driftwake.',
		icon: 'spark'
	},
	{
		id: 'driftwake.full-refit',
		game: 'driftwake',
		name: 'Full Refit',
		how: 'End a game of Driftwake with all four ship part sockets filled.',
		icon: 'coins'
	},
	{
		id: 'quayside.win',
		game: 'quayside',
		name: 'Harbour Baron',
		how: 'Win a game of Quayside.',
		icon: 'trophy'
	},
	{
		id: 'quayside.full',
		game: 'quayside',
		name: 'Full House',
		how: 'Grow a business to its trade’s full size.',
		icon: 'star'
	},
	{
		id: 'quayside.dealer',
		game: 'quayside',
		name: 'Dealmaker',
		how: 'Close a deal with every other player in one game.',
		icon: 'swap'
	},
	{
		id: 'quayside.shops',
		game: 'quayside',
		name: 'Shopkeeper',
		how: 'End a game with more shops than anyone else.',
		icon: 'coins'
	},
	{
		id: 'emberholm.win',
		game: 'emberholm',
		name: 'Island Keeper',
		how: 'Win a game of Emberholm.',
		icon: 'trophy'
	},
	{
		id: 'emberholm.crowns',
		game: 'emberholm',
		name: 'Both Honours',
		how: 'Hold the longest road and the largest watch when you win.',
		icon: 'crown'
	},
	{
		id: 'emberholm.corner',
		game: 'emberholm',
		name: 'Cornered',
		how: 'Take five or more cards when you corner the market.',
		icon: 'coins'
	},
	{
		id: 'emberholm.landslide',
		game: 'emberholm',
		name: 'Landslide',
		how: 'Win with nobody else above six points.',
		icon: 'spark'
	},
	{
		id: 'emberholm.ashfleet.win',
		game: 'emberholm',
		expansion: 'ashfleet',
		name: 'Fleetbreaker',
		how: 'Win a game of Emberholm with the Ashfleet expansion.',
		icon: 'trophy'
	},
	{
		id: 'emberholm.ashfleet.shield',
		game: 'emberholm',
		expansion: 'ashfleet',
		name: 'Shield of the Isle',
		how: 'Hold three Shields at once.',
		icon: 'shield'
	},
	{
		id: 'emberholm.ashfleet.metropolises',
		game: 'emberholm',
		expansion: 'ashfleet',
		name: 'Two Metropolises',
		how: 'End a game holding two metropolises.',
		icon: 'crown'
	},
	{
		id: 'emberholm.ashfleet.unbroken',
		game: 'emberholm',
		expansion: 'ashfleet',
		name: 'Unbroken',
		how: 'Win after the fleet has landed without ever losing a city to it.',
		icon: 'star'
	},
	{
		id: 'taproom.win',
		game: 'taproom',
		name: 'House Favourite',
		how: 'Win a game of Taproom.',
		icon: 'trophy'
	},
	{
		id: 'taproom.renovated',
		game: 'taproom',
		name: 'Fully Renovated',
		how: 'Improve every tile of your tavern.',
		icon: 'spark'
	},
	{
		id: 'taproom.century',
		game: 'taproom',
		name: 'A Hundred Points',
		how: 'Finish a game of Taproom with 100 or more points.',
		icon: 'crown'
	},
	{
		id: 'mainline.win',
		game: 'mainline',
		name: 'Station Master',
		how: 'Win a game of Mainline.',
		icon: 'trophy'
	},
	{
		id: 'mainline.express',
		game: 'mainline',
		name: 'The Long Way Round',
		how: 'Finish a game of Mainline with the longest line.',
		icon: 'spark'
	},
	{
		id: 'mainline.punctual',
		game: 'mainline',
		name: 'Always on Time',
		how: 'Finish a game of Mainline with five or more tickets, every one of them done.',
		icon: 'crown'
	},
	{
		id: 'colossi.win',
		game: 'colossi',
		name: 'City Founder',
		how: 'Win a game of Colossi.',
		icon: 'trophy'
	},
	{
		id: 'colossi.crowned',
		game: 'colossi',
		name: 'To the Top',
		how: 'Win a game of Colossi with every stage of your monument raised.',
		icon: 'crown'
	},
	{
		id: 'colossi.scholar',
		game: 'colossi',
		name: 'Great Library',
		how: 'Score 30 points or more from learning in a game of Colossi.',
		icon: 'spark'
	},
	{
		id: 'colossi.conqueror',
		game: 'colossi',
		name: 'Six for Six',
		how: 'Win all six conflicts in a game of Colossi.',
		icon: 'shield'
	},
	{
		id: 'hedgerow.win',
		game: 'hedgerow',
		name: 'Head Warden',
		how: 'Win a game of Hedgerow.',
		icon: 'trophy'
	},
	{
		id: 'hedgerow.hundred',
		game: 'hedgerow',
		name: 'A Hundred in the Hedge',
		how: 'Finish a game of Hedgerow with 100 points or more.',
		icon: 'spark'
	},
	{
		id: 'hedgerow.full',
		game: 'hedgerow',
		name: 'No Room at the Inn',
		how: 'Finish a game of Hedgerow with all five spaces of a habitat filled.',
		icon: 'crown'
	},
	{
		id: 'hedgerow.flock',
		game: 'hedgerow',
		name: 'Safety in Numbers',
		how: 'Finish a game of Hedgerow with six or more cards tucked under one bird.',
		icon: 'users'
	},
	{
		id: 'hedgerow.twitcher',
		game: 'hedgerow',
		name: 'Seen It First',
		how: 'Beat the Twitcher at Hedgerow at their most obsessed.',
		icon: 'shield'
	},
	{
		id: 'any.ten',
		game: null,
		name: 'Regular',
		how: 'Finish ten games with other people.',
		icon: 'users'
	},
	{
		id: 'any.tour',
		game: null,
		name: 'Grand Tour',
		how: 'Finish a game of every kind.',
		icon: 'cards'
	},
	{
		id: 'any.sport',
		game: null,
		name: 'Good Sport',
		how: 'Finish twenty games without leaving one early.',
		icon: 'shield'
	}
];

export const achievement = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);

/** Titles anyone can wear, before earning any. */
export const STARTER_TITLES = [
	'Newcomer',
	'Weekend Player',
	'Rules Lawyer',
	'Snack Keeper',
	'Quiet Strategist',
	'Wildcard',
	'Card Shuffler',
	'Table Talker'
];

/** Every title this browser may wear: the starters and one per earned achievement. */
export function titlesFor(earned: readonly string[]): string[] {
	return [
		...STARTER_TITLES,
		...ACHIEVEMENTS.filter((a) => earned.includes(a.id)).map((a) => a.name)
	];
}
