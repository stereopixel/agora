/**
 * The `emberholm` pack, from recordings (CC0, credited in `art/audio/LICENSES.md`): an island of
 * wooden pieces on a table, the robber's stone figure, and the expansions' fleet, ships and
 * guards. The base game's building, harvest and honours are the island's own; dice and plain card
 * moves use the shared `ui` sounds (`dice.roll`, `card.move`).
 */
import type { Recipe, Take } from '../layers.js';

export const EMBERHOLM: Record<string, Recipe> = {
	// a road: a wooden plank laid down on gravel
	'emberholm.road': ([0, 2, -2] as const).map((pitch): Take => ({
		kind: 'world',
		room: 0.06,
		layers: [
			{
				src: 'rubberduck-wood-metal/wood_hit_01.ogg',
				to: 0.3,
				pitch: pitch - 2,
				lp: 5000,
				fadeOut: 0.08
			},
			{ src: 'tinyworlds-steps/gravel.ogg', at: 0.03, to: 0.18, gain: -9, fadeOut: 0.06 }
		]
	})),
	// a settlement: a little timber house knocked together, two hammer blows
	'emberholm.settlement': ([0, 1] as const).map((n): Take => ({
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: `rubberduck-wood-metal/wood_hammer_0${n + 1}.ogg`, to: 0.3, fadeOut: 0.08 },
			{
				src: `rubberduck-wood-metal/wood_hammer_0${2 - n}.ogg`,
				at: 0.2,
				to: 0.3,
				pitch: 2,
				gain: -4,
				fadeOut: 0.08
			}
		]
	})),
	// a city: a stone set in its walls, iron rung on it, and a small bell from the new tower
	'emberholm.city': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'qubodup-impact/Stone.ogg', pitch: -2, lp: 4000, fadeOut: 0.2 },
			{ src: 'rubberduck-wood-metal/hammer_01.ogg', at: 0.16, gain: -6, fadeOut: 0.15 },
			{ src: 'pwl-bells/ding3.wav', at: 0.3, pitch: 5, gain: -14, fadeOut: 0.6 }
		]
	},
	// one card of goods landing in a hand: a crate's wooden knock over a sack, pitched up a scale at
	// play time as a payout grows (`story.ts`)
	'emberholm.goods': {
		kind: 'ui',
		room: 0.08,
		layers: [
			{ src: 'rubberduck-100/wooden_02.ogg', gain: -4, to: 0.2, hp: 200, fadeOut: 0.08 },
			{ src: 'kenney-rpg/cloth2.ogg', gain: -14, to: 0.16, hp: 500, fadeOut: 0.06 }
		]
	},
	// a good haul: a warm bell over goods set down
	'emberholm.haul': {
		kind: 'world',
		room: 0.16,
		layers: [
			{ src: 'pwl-bells/ding2.flac', gain: -7, to: 0.9, fadeOut: 0.5 },
			{ src: 'pwl-bells/ding2.flac', at: 0.09, pitch: 4, gain: -9, to: 0.9, fadeOut: 0.5 },
			{ src: 'kenney-rpg/cloth1.ogg', gain: -10, hp: 250, fadeOut: 0.1 }
		]
	},
	// a card stolen: a quick swish and a card slipped out of a hand
	'emberholm.steal': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'artisticdude-swishes/swish1.wav', gain: -5, hp: 250, fadeOut: 0.08 },
			{ src: 'kenney-casino/card-slide-1.ogg', at: 0.06, gain: -6, hp: 300 }
		]
	},
	// a trade struck: goods handed over and an agreed knock on the crate
	'emberholm.trade': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'kenney-rpg/cloth1.ogg', gain: -5, hp: 200 },
			{ src: 'rubberduck-100/wooden_01.ogg', at: 0.12, gain: -5, to: 0.25, fadeOut: 0.08 },
			{ src: 'rubberduck-100/wooden_03.ogg', at: 0.24, gain: -7, pitch: 3, to: 0.25, fadeOut: 0.08 }
		]
	},
	// an offer turned down: paper crushed and two falling notes
	'emberholm.refused': {
		kind: 'ui',
		room: 0.1,
		layers: [
			{ src: 'luckius-paper/crushed-2.flac', to: 0.45, gain: -6, hp: 250, fadeOut: 0.12 },
			{
				src: 'pwl-bells/ding2.flac',
				at: 0.04,
				pitch: -10,
				gain: -5,
				to: 0.3,
				fadeOut: 0.12,
				lp: 3000
			},
			{
				src: 'pwl-bells/ding2.flac',
				at: 0.2,
				pitch: -14,
				gain: -5,
				to: 0.45,
				fadeOut: 0.25,
				lp: 2500
			}
		]
	},
	// a city burns: stone giving way and the fire taking hold
	'emberholm.burn': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'rubberduck-breaking/bfh1_rock_breaking_01.ogg', gain: -3, lp: 4000, fadeOut: 0.2 },
			{ src: 'trex0n-fire/a-small-fire-will-do.ogg', at: 0.1, to: 1.8, gain: -2, fadeOut: 0.7 }
		]
	},
	// longest road or strongest watch taken: the first notes of a fanfare
	'emberholm.honour': {
		kind: 'world',
		room: 0.2,
		layers: [{ src: 'spring-fanfares/fanfares.ogg', from: 13.72, to: 14.6, gain: -4, fadeOut: 0.3 }]
	},
	// the robber's heavy stone figure set down on a hex, a dull crack under it
	'emberholm.robber': ([0, -2] as const).map((pitch): Take => ({
		kind: 'hit',
		room: 0.1,
		layers: [
			{ src: 'qubodup-impact/Stone.ogg', pitch: pitch - 3, lp: 3500, fadeOut: 0.2 },
			{ src: 'rubberduck-breaking/bfh1_hit_02.ogg', at: 0.01, pitch: -5, gain: -9, lp: 1800 }
		]
	})),
	// Ashfleet: the fleet's horns carry over the water, nearer each step
	'emberholm.fleet': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'eldritch-grim-horns/horns-0-8s.flac', to: 1.6, gain: -4, lp: 4000, fadeOut: 0.6 }
		]
	},
	// a palisade raised: stakes hammered into the ground
	'emberholm.palisade': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_hammer_01.ogg', to: 0.4, fadeOut: 0.1 },
			{ src: 'rubberduck-wood-metal/wood_hammer_02.ogg', at: 0.28, gain: -3, to: 0.4, fadeOut: 0.1 }
		]
	},
	// a guard hired, raised or sent: a blade drawn
	'emberholm.guard': ([1, 3] as const).map((n): Take => ({
		kind: 'world',
		room: 0.08,
		layers: [{ src: `starninjas-swords/clash${n}.ogg`, to: 0.45, gain: -5, hp: 400, fadeOut: 0.15 }]
	})),
	// a city improved: hammer on metal
	'emberholm.improve': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_01.ogg', fadeOut: 0.15 },
			{ src: 'rubberduck-wood-metal/hammer_04.ogg', at: 0.22, gain: -4, fadeOut: 0.15 }
		]
	},
	// a metropolis: a fanfare from its walls and a deep bell
	'emberholm.metropolis': {
		kind: 'world',
		room: 0.3,
		layers: [
			{ src: 'spring-fanfares/fanfares.ogg', from: 13.72, to: 15, gain: -3, fadeOut: 0.4 },
			{ src: 'pwl-bells/ding3.wav', at: 0.05, pitch: -12, gain: -8, fadeOut: 0.8 }
		]
	},
	// a progress card drawn: a card laid down
	'emberholm.card': (['card-place-1', 'card-place-2'] as const).map((c): Take => ({
		kind: 'ui',
		room: 0.05,
		layers: [
			{ src: `kenney-casino/${c}.ogg`, hp: 200 },
			{ src: 'kenney-casino/card-slide-2.ogg', at: 0.02, gain: -10, hp: 400 }
		]
	})),
	// Tidewild: a ship set on the water or sailed: a hull's knock and a sail filling
	'emberholm.ship': {
		kind: 'world',
		room: 0.14,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_hit_01.ogg', pitch: -4, lp: 3000, fadeOut: 0.1 },
			{ src: 'kenney-rpg/cloth2.ogg', at: 0.05, gain: -4, fadeOut: 0.15 }
		]
	},
	// mist lifting off a hex: a soft shimmer
	'emberholm.reveal': {
		kind: 'ui',
		room: 0.3,
		layers: [
			{ src: 'artisticdude-swishes/swish3.wav', gain: -6, lp: 5000 },
			{ src: 'rubberduck-rpg/spell_01.ogg', at: 0.06, gain: -10, to: 0.8, fadeOut: 0.3 }
		]
	},
	// landfall: a keel on gravel and footsteps ashore
	'emberholm.landfall': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'tinyworlds-steps/gravel.ogg', to: 0.35, fadeOut: 0.05 },
			{ src: 'rubberduck-wood-metal/wood_hit_03.ogg', at: 0.02, pitch: -5, gain: -6, lp: 2500 }
		]
	},
	// the corsair moves: a low horn and a blade
	'emberholm.corsair': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'eldritch-grim-horns/horns-0-8s.flac', to: 0.8, pitch: -5, gain: -6, fadeOut: 0.3 },
			{ src: 'starninjas-swords/clash3.ogg', at: 0.15, gain: -8, to: 0.4, fadeOut: 0.1 }
		]
	},
	// cloth from the looms
	'emberholm.cloth': {
		kind: 'ui',
		room: 0.06,
		layers: [{ src: 'kenney-rpg/cloth1.ogg', fadeOut: 0.1 }]
	},
	// a stage of the works built: timber knocked into place
	'emberholm.stage': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_slam_01.ogg', gain: -2, fadeOut: 0.15 },
			{ src: 'rubberduck-wood-metal/wood_hammer_02.ogg', at: 0.18, gain: -6, to: 0.4 }
		]
	},
	// a keep raided: stone breaking and steel
	'emberholm.raid': {
		kind: 'hit',
		room: 0.12,
		layers: [
			{ src: 'rubberduck-breaking/bfh1_rock_breaking_01.ogg', gain: -2, fadeOut: 0.2 },
			{ src: 'starninjas-swords/clash4.ogg', at: 0.05, gain: -6, to: 0.4 }
		]
	}
};
