/**
 * The `hedgerow` pack, from recordings: what a naturalist hears along a hedge. Real birds call when
 * a power works, steps go through leaves, grass and wet ground for the three habitats, seed drops
 * into a wooden tray, an egg settles in straw, notes are leafed over in a book.
 */
import type { Recipe, Take } from '../layers.js';

const BIRDS = 'isaiah658-birds/chirps-11-17s.ogg';
const BELL = 'pwl-bells/ding3.wav';

/** One call cut out of the recording. */
const call = (from: number, to: number): Take => ({
	kind: 'ui',
	room: 0.3,
	layers: [{ src: BIRDS, from, to, hp: 1200, fadeIn: 0.02, fadeOut: 0.06 }]
});
/** Seed or a berry into a wooden tray. */
const drop = (src: string, pitch: number): Take => ({
	kind: 'ui',
	room: 0.06,
	layers: [
		{ src, pitch, gain: -4, hp: 150 },
		{ src: 'wuzzy-dice/wood-die-1.flac', to: 0.18, pitch: 7, gain: -10, fadeOut: 0.1 }
	]
});

export const HEDGEROW: Record<string, Recipe> = {
	// a card taken or given: stiff paper
	'hedgerow.card': [
		{ kind: 'ui', room: 0.05, layers: [{ src: 'rubberduck-100/paper_02.ogg', gain: -3, hp: 200 }] },
		{
			kind: 'ui',
			room: 0.05,
			layers: [{ src: 'rubberduck-100/paper_02.ogg', pitch: 3, gain: -4, hp: 200 }]
		}
	],
	// a bird settles: wings, then its feet on the twig
	'hedgerow.land': {
		kind: 'world',
		room: 0.15,
		layers: [
			{ src: 'artisticdude-swishes/swish1.wav', pitch: -5, gain: -8, lp: 3500 },
			{ src: 'artisticdude-swishes/swish3.wav', at: 0.09, pitch: -4, gain: -8, lp: 3500 },
			{ src: 'tinyworlds-steps/leaves01.ogg', at: 0.18, gain: -3 }
		]
	},
	// its power works: it calls
	'hedgerow.call': [call(0.16, 0.5), call(3.62, 3.9), call(4.98, 5.36)],
	'hedgerow.copse': {
		kind: 'world',
		room: 0.12,
		layers: [
			{ src: 'tinyworlds-steps/leaves02.ogg', gain: -3 },
			{ src: 'tinyworlds-steps/leaves01.ogg', at: 0.32, gain: -5 }
		]
	},
	'hedgerow.meadow': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'kenney-rpg/cloth2.ogg', gain: -5, hp: 700 },
			{ src: 'tinyworlds-steps/leaves01.ogg', at: 0.24, pitch: 4, gain: -8, hp: 900 }
		]
	},
	'hedgerow.mere': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'tinyworlds-steps/mud02.ogg', gain: -3 },
			{ src: 'tinyworlds-steps/mud02.ogg', at: 0.28, pitch: 2, gain: -5 }
		]
	},
	'hedgerow.food': [
		drop('rubberduck-rpg/item_wood_02.ogg', 5),
		drop('rubberduck-rpg/item_wood_03.ogg', 4),
		drop('rubberduck-100/wooden_01.ogg', 6)
	],
	// an egg into the straw
	'hedgerow.egg': {
		kind: 'ui',
		room: 0.05,
		layers: [
			{ src: 'rubberduck-100/wooden_02.ogg', to: 0.14, pitch: 9, gain: -4, fadeOut: 0.08 },
			{ src: 'tinyworlds-steps/leaves02.ogg', to: 0.2, pitch: 6, gain: -12, hp: 900, fadeOut: 0.12 }
		]
	},
	// a card slid under a bird
	'hedgerow.tuck': {
		kind: 'ui',
		room: 0.05,
		layers: [
			{ src: 'rubberduck-100/paper_02.ogg', to: 0.3, pitch: -3, gain: -3, fadeOut: 0.15 },
			{ src: 'kenney-rpg/bookPlace1.ogg', at: 0.16, gain: -8 }
		]
	},
	// wooden dice into the feeder
	'hedgerow.dice': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'wuzzy-dice/wood-die-3.flac', gain: -3 },
			{ src: 'wuzzy-dice/wood-die-1.flac', at: 0.12, pitch: 2, gain: -6 }
		]
	},
	// it gets away: leaves, and nothing
	'hedgerow.miss': {
		kind: 'ui',
		room: 0.2,
		layers: [
			{ src: 'artisticdude-swishes/swish1.wav', pitch: -7, gain: -6, lp: 2400 },
			{ src: 'tinyworlds-steps/leaves01.ogg', at: 0.1, pitch: -4, gain: -6, lp: 2600 }
		]
	},
	// a point counted: a small clear bell
	'hedgerow.count': {
		kind: 'ui',
		room: 0.1,
		layers: [{ src: BELL, to: 0.4, pitch: 3, gain: -6, fadeOut: 0.28 }]
	},
	// the sum is written down
	'hedgerow.score': {
		kind: 'world',
		room: 0.12,
		layers: [
			{ src: 'kenney-rpg/bookPlace1.ogg', gain: -4 },
			{ src: BELL, at: 0.05, to: 1, pitch: -2, gain: -7, fadeOut: 0.6 }
		]
	},
	// a new round: a page turned, and the birds start again
	'hedgerow.round': {
		kind: 'world',
		room: 0.3,
		layers: [
			{ src: 'luckius-paper/crushed-2.flac', to: 0.3, gain: -10, hp: 700, fadeOut: 0.15 },
			{ src: BIRDS, from: 3.55, to: 5.4, at: 0.2, hp: 1200, gain: -2, fadeIn: 0.04, fadeOut: 0.3 }
		]
	}
};
