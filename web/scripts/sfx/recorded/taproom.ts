/**
 * The `taproom` pack, from recordings: an evening in a tavern. The door as guests come in, a chair
 * for each who sits down, wooden dice on a wooden table, coins and mugs that climb a scale as they
 * are counted (`countUp`), steps on the Monastery's stone, its bell for a gift, a hammer for an
 * improved tile. No casino chips: every sound is something that is in the room.
 */
import type { Recipe } from '../layers.js';

const DING = 'pwl-bells/ding2.flac';

export const TAPROOM: Record<string, Recipe> = {
	// a new evening: the town bell, low and far
	'taproom.evening': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'pwl-bells/ding3.wav', pitch: -7, gain: -3, fadeOut: 0.7 },
			{ src: 'pwl-bells/ding3.wav', at: 0.55, pitch: -7, gain: -8, fadeOut: 0.7 }
		]
	},
	// a guest sits down: a chair, then their weight on it
	'taproom.guest': [
		{
			kind: 'world',
			room: 0.12,
			layers: [
				{ src: 'rubberduck-100/wooden_01.ogg', gain: -4, lp: 3500 },
				{ src: 'kenney-rpg/cloth1.ogg', at: 0.05, gain: -10, hp: 200 }
			]
		},
		{
			kind: 'world',
			room: 0.12,
			layers: [
				{ src: 'rubberduck-100/wooden_03.ogg', gain: -4, lp: 3500 },
				{ src: 'kenney-rpg/cloth2.ogg', at: 0.05, gain: -10, hp: 200 }
			]
		}
	],
	// a die picked off the coaster
	'taproom.pick': {
		kind: 'ui',
		room: 0.06,
		layers: [{ src: 'wuzzy-dice/wood-die-3.flac', to: 0.22, pitch: 3, gain: -4, fadeOut: 0.08 }]
	},
	// a die set down on wood
	'taproom.place': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'wuzzy-dice/wood-die-1.flac', to: 0.3, gain: -3, fadeOut: 0.1 },
			{ src: 'rubberduck-100/wooden_02.ogg', gain: -9, lp: 2500 }
		]
	},
	// the tavern door
	'taproom.door': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'kenney-rpg/doorOpen_1.ogg', gain: -3, lp: 6000 },
			{ src: 'kenney-rpg/doorClose_4.ogg', at: 0.75, gain: -8, lp: 4000 }
		]
	},
	// one coin into the cashbox; `countUp` pitches it
	'taproom.coin': {
		kind: 'world',
		room: 0.1,
		layers: [{ src: 'starninjas-coins/coin-1.ogg', to: 0.45, gain: -2, hp: 300, fadeOut: 0.15 }]
	},
	// one mug set on the counter, full; `countUp` pitches it
	'taproom.beer': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'rubberduck-100/glass_01.ogg', gain: -4, pitch: -3, lp: 5000 },
			{ src: 'rubberduck-100/wooden_02.ogg', at: 0.02, gain: -9, lp: 1800 }
		]
	},
	// one step along the Monastery
	'taproom.step': [
		{
			kind: 'world',
			room: 0.3,
			layers: [{ src: 'kenney-rpg/footstep00.ogg', gain: -3 }]
		},
		{
			kind: 'world',
			room: 0.3,
			layers: [{ src: 'kenney-rpg/footstep02.ogg', gain: -3 }]
		}
	],
	// the Monastery gives something
	'taproom.bell': {
		kind: 'world',
		room: 0.3,
		layers: [
			{ src: DING, gain: -4, to: 0.9, fadeOut: 0.4 },
			{ src: DING, at: 0.16, pitch: 5, gain: -7, to: 0.9, fadeOut: 0.4 }
		]
	},
	// a card laid on top of the deck
	'taproom.card': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'rubberduck-100/paper_02.ogg', gain: -4, hp: 300, to: 0.4, fadeOut: 0.12 },
			{ src: 'kenney-rpg/bookPlace1.ogg', at: 0.14, gain: -7, hp: 150 }
		]
	},
	// a Noble is won: a small rising chime over rich cloth
	'taproom.noble': {
		kind: 'world',
		room: 0.25,
		layers: [
			{ src: 'kenney-rpg/cloth2.ogg', gain: -10, hp: 250 },
			{ src: DING, at: 0.05, gain: -6, to: 0.7, fadeOut: 0.35 },
			{ src: DING, at: 0.19, pitch: 4, gain: -5, to: 0.7, fadeOut: 0.35 },
			{ src: DING, at: 0.33, pitch: 7, gain: -4, to: 1, fadeOut: 0.5 }
		]
	},
	// a tile improved: two hammer taps and the new piece pushed home
	'taproom.build': {
		kind: 'world',
		room: 0.12,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_hammer_01.ogg', gain: -4 },
			{ src: 'rubberduck-wood-metal/wood_hammer_02.ogg', at: 0.2, gain: -3 },
			{ src: 'rubberduck-wood-metal/wood_close_01.ogg', at: 0.42, gain: -6 }
		]
	},
	// what doesn't keep overnight: a mug knocked over, coins rolling off
	'taproom.spill': {
		kind: 'world',
		room: 0.15,
		layers: [
			{ src: 'rubberduck-100/glass_04.ogg', pitch: -5, gain: -5, lp: 4500 },
			{ src: 'kenney-rpg/handleCoins.ogg', at: 0.12, pitch: -3, gain: -8, to: 0.7, fadeOut: 0.25 }
		]
	}
};
