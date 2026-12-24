/**
 * Lazy registry of interactive tutorials per game.
 * Supports multiple tutorials per game (e.g. asymmetric factions later) while code-splitting
 * each game's tutorial script alongside its UI.
 */
import type { GameId } from '#lib/engine/index.js';
import type { TutorialDef, TutorialMeta } from './types.js';

interface RegistryEntry {
	meta: TutorialMeta;
	load: () => Promise<TutorialDef<any, any, any, any>>;
}

const REGISTRY: Partial<Record<GameId, RegistryEntry[]>> = {
	marchwall: [
		{
			meta: {
				id: 'marchwall-basics',
				game: 'marchwall',
				title: 'Learn Marchwall',
				summary:
					'Play a short guided match covering tiles, followers, scoring, priories and farmers.',
				duration: '5 min'
			},
			load: () => import('./games/marchwall.js').then((m) => m.marchwallTutorial)
		}
	],
	emberholm: [
		{
			meta: {
				id: 'emberholm-basics',
				game: 'emberholm',
				title: 'Learn Emberholm',
				summary:
					'Settle the island, trade resources, move the robber, build cities, claim Longest Road, and reach 10 points.',
				duration: '7 min'
			},
			load: () => import('./games/emberholm.js').then((m) => m.emberholmTutorial)
		}
	],
	driftwake: [
		{
			meta: {
				id: 'driftwake-basics',
				game: 'driftwake',
				title: 'Learn Driftwake',
				summary:
					'Fly a solo contract, block hazard dice, install ship parts, hire crew, negotiate co-op deals, and claim secret objectives to win.',
				duration: '6 min'
			},
			load: () => import('./games/driftwake.js').then((m) => m.driftwakeTutorial)
		}
	],
	quayside: [
		{
			meta: {
				id: 'quayside-basics',
				game: 'quayside',
				title: 'Learn Quayside',
				summary:
					'Claim adjacent lots, strike deals for tiles and built shops, and grow complete businesses in a 2-year harbour match.',
				duration: '5 min'
			},
			load: () => import('./games/quayside.js').then((m) => m.quaysideTutorial)
		}
	],
	taproom: [
		{
			meta: {
				id: 'taproom-basics',
				game: 'taproom',
				title: 'Learn Taproom',
				summary:
					'Draft dice from coasters, serve guests for Thalers and Beer, boost dice with Dishwashers, flip tiles for Nobles, and build the highest-scoring deck.',
				duration: '6 min'
			},
			load: () => import('./games/taproom.js').then((m) => m.taproomTutorial)
		}
	],
	colossi: [
		{
			meta: {
				id: 'colossi-basics',
				game: 'colossi',
				title: 'Learn Colossi',
				summary:
					'Play a whole first age: goods, buying from neighbours, a stage and two conflicts.',
				duration: '4 min'
			},
			load: () => import('./games/colossi.js').then((m) => m.colossiTutorial)
		}
	],
	mainline: [
		{
			meta: {
				id: 'mainline-basics',
				game: 'mainline',
				title: 'Learn Mainline',
				summary:
					'Keep two tickets, then join their cities: an open route, a ferry, a tunnel and a station.',
				duration: '4 min'
			},
			load: () => import('./games/mainline.js').then((m) => m.mainlineTutorial)
		}
	],
	hedgerow: [
		{
			meta: {
				id: 'hedgerow-basics',
				game: 'hedgerow',
				title: 'Learn Hedgerow',
				summary:
					'Settle three small birds: feed, lay, draw, and see each habitat grow with its birds.',
				duration: '4 min'
			},
			load: () => import('./games/hedgerow.js').then((m) => m.hedgerowTutorial)
		}
	],
	briarwood: [
		{
			meta: {
				id: 'briarwood-marquise',
				game: 'briarwood',
				title: 'The Marquise',
				summary:
					'Start here! Learn universal Briarwood rules (Rule, Crafting, Movement, Battle) alongside the Marquise’s timber and building engine.',
				duration: '6 min',
				tag: 'Start here'
			},
			load: () => import('./games/briarwood/marquise.js').then((m) => m.marquiseTutorial)
		},
		{
			meta: {
				id: 'briarwood-eyrie',
				game: 'briarwood',
				title: 'Eyrie Dynasties',
				summary:
					'Choose a Lord, program your four-column Edict with Bird wildcards, carry out actions left-to-right without Disgrace, and snowball Dusk points.',
				duration: '5 min'
			},
			load: () => import('./games/briarwood/eyrie.js').then((m) => m.eyrieTutorial)
		},
		{
			meta: {
				id: 'briarwood-alliance',
				game: 'briarwood',
				title: 'Woodland Alliance',
				summary:
					'Spread Unrest from the shadows, profit from enemy Outrage, spark an Uprising to seize a Den, drill Captains, and win with Dusk Night Raids.',
				duration: '6 min'
			},
			load: () => import('./games/briarwood/alliance.js').then((m) => m.allianceTutorial)
		},
		{
			meta: {
				id: 'briarwood-vagabond',
				game: 'briarwood',
				title: 'The Vagabond',
				summary:
					'Wander the woods solo: manage your Satchel of items, Explore Ruins, complete escalating Quests, Craft with your Hammer, and Aid factions to win.',
				duration: '6 min'
			},
			load: () => import('./games/briarwood/vagabond.js').then((m) => m.vagabondTutorial)
		}
	]
};

/** Metadata for every tutorial available for `game` (empty if none yet). */
export function tutorialsFor(game: GameId): TutorialMeta[] {
	return (REGISTRY[game] ?? []).map((e) => e.meta);
}

/** Whether `game` has at least one interactive tutorial. */
export function hasTutorial(game: GameId): boolean {
	return (REGISTRY[game]?.length ?? 0) > 0;
}

/** Loads a tutorial definition by `game` and optional `id` (defaults to the first). */
export async function loadTutorial(
	game: GameId,
	id?: string | null
): Promise<TutorialDef<any, any, any, any> | null> {
	const list = REGISTRY[game];
	if (!list?.length) return null;
	const entry = id ? list.find((e) => e.meta.id === id) : list[0];
	return entry ? entry.load() : null;
}
