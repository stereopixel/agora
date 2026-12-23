/**
 * The `driftwake` pack, from recordings: inside a working starship. Switches and latches, metal on
 * metal, a hatch, a radio's two tones. Cards slide like plates into a rack; what a contract needs
 * fills with a click that climbs as it nears done; Credits chink as they are counted (`countUp`).
 */
import type { Recipe } from '../layers.js';

const DING = 'pwl-bells/ding2.flac';
const LOW = 'pwl-bells/ding3.wav';

export const DRIFTWAKE: Record<string, Recipe> = {
	// a panel switch: whose turn it is, a contract opened to terms
	'driftwake.switch': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'kenney-interface/click_005.ogg', gain: -3 },
			{
				src: 'rubberduck-wood-metal/hammer_04.ogg',
				at: 0.05,
				gain: -15,
				lp: 3000,
				to: 0.4,
				fadeOut: 0.2
			}
		]
	},
	// a card slid into its lane
	'driftwake.card': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'rubberduck-100/paper_02.ogg', gain: -4, hp: 300, to: 0.4, fadeOut: 0.12 },
			{ src: 'kenney-interface/click_002.ogg', at: 0.2, gain: -10 }
		]
	},
	// a requirement fills; the story pitches it up as the contract nears done
	'driftwake.fill': {
		kind: 'world',
		room: 0.14,
		layers: [
			{ src: 'kenney-interface/click_003.ogg', gain: -5 },
			{ src: DING, at: 0.01, pitch: -5, gain: -10, to: 0.4, fadeOut: 0.25 }
		]
	},
	// everything the contract needs is there
	'driftwake.met': {
		kind: 'world',
		room: 0.25,
		layers: [
			{ src: DING, gain: -6, pitch: -5, to: 0.6, fadeOut: 0.3 },
			{ src: DING, at: 0.13, gain: -5, to: 0.8, fadeOut: 0.4 }
		]
	},
	// terms proposed: the radio calls
	'driftwake.offer': {
		kind: 'ui',
		room: 0.12,
		layers: [
			{ src: DING, pitch: -3, gain: -7, to: 0.35, fadeOut: 0.2 },
			{ src: DING, at: 0.15, pitch: 2, gain: -7, to: 0.45, fadeOut: 0.25 }
		]
	},
	// agreed: a latch closes
	'driftwake.agree': {
		kind: 'ui',
		room: 0.1,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_03.ogg', gain: -4 },
			{ src: DING, at: 0.08, pitch: 2, gain: -12, to: 0.4, fadeOut: 0.25 }
		]
	},
	// turned down, given up, thrown away
	'driftwake.no': {
		kind: 'ui',
		room: 0.1,
		layers: [
			{ src: 'kenney-interface/click_005.ogg', pitch: -6, gain: -3 },
			{ src: LOW, at: 0.04, pitch: -9, gain: -14, to: 0.4, fadeOut: 0.25 }
		]
	},
	// the hatch shuts and the ship is off
	'driftwake.launch': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_03.ogg', gain: -5 },
			{ src: 'kenney-rpg/doorClose_4.ogg', at: 0.18, pitch: -5, gain: -3, lp: 2500 },
			{ src: 'kenney-rpg/cloth1.ogg', at: 0.35, pitch: -12, gain: -4, lp: 1400, fadeOut: 0.3 }
		]
	},
	// the contract is done: a rising call
	'driftwake.done': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: DING, pitch: -5, gain: -6, to: 0.7, fadeOut: 0.35 },
			{ src: DING, at: 0.14, gain: -5, to: 0.7, fadeOut: 0.35 },
			{ src: DING, at: 0.28, pitch: 4, gain: -4, to: 0.8, fadeOut: 0.4 },
			{ src: DING, at: 0.42, pitch: 7, gain: -3, to: 1.2, fadeOut: 0.7 }
		]
	},
	// it failed: metal gives, a low bell
	'driftwake.failed': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_04.ogg', pitch: -7, gain: -4, lp: 3500 },
			{ src: LOW, at: 0.15, pitch: -8, gain: -5, to: 1.3, fadeOut: 0.8 },
			{ src: LOW, at: 0.45, pitch: -11, gain: -6, to: 1.3, fadeOut: 0.8 }
		]
	},
	// one Credit; `countUp` pitches it
	'driftwake.credit': {
		kind: 'world',
		room: 0.1,
		layers: [{ src: 'starninjas-coins/coin-1.ogg', to: 0.4, gain: -2, hp: 500, fadeOut: 0.15 }]
	},
	// Prestige: a clear bell
	'driftwake.prestige': {
		kind: 'world',
		room: 0.3,
		layers: [
			{ src: DING, pitch: 2, gain: -4, to: 1, fadeOut: 0.6 },
			{ src: DING, at: 0.1, pitch: 9, gain: -10, to: 0.8, fadeOut: 0.5 }
		]
	},
	// hazard gets through: the hull is struck
	'driftwake.hazard': {
		kind: 'world',
		room: 0.3,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_04.ogg', pitch: -4, gain: -2, lp: 5000 },
			{ src: 'rubberduck-100/wooden_03.ogg', pitch: -8, gain: -5, lp: 900 }
		]
	},
	// a part lifted off its rack, or switched on
	'driftwake.part': {
		kind: 'world',
		room: 0.12,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_01.ogg', gain: -3 },
			{ src: 'kenney-interface/click_003.ogg', at: 0.12, gain: -9 }
		]
	},
	// and bolted into its socket
	'driftwake.install': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_04.ogg', gain: -4, lp: 6000, to: 0.7, fadeOut: 0.3 },
			{ src: 'rubberduck-wood-metal/hammer_03.ogg', at: 0.12, gain: -4 }
		]
	},
	// someone comes aboard
	'driftwake.crew': {
		kind: 'world',
		room: 0.25,
		layers: [
			{ src: 'kenney-rpg/footstep00.ogg', gain: -4 },
			{ src: 'kenney-rpg/footstep02.ogg', at: 0.22, gain: -4 },
			{ src: DING, at: 0.4, pitch: -1, gain: -11, to: 0.5, fadeOut: 0.3 }
		]
	},
	// an objective claimed: the biggest moment there is
	'driftwake.claim': {
		kind: 'world',
		room: 0.4,
		layers: [
			{ src: LOW, pitch: -5, gain: -6, to: 1.6, fadeOut: 1 },
			{ src: DING, at: 0.08, pitch: -1, gain: -6, to: 0.8, fadeOut: 0.4 },
			{ src: DING, at: 0.24, pitch: 4, gain: -5, to: 0.8, fadeOut: 0.4 },
			{ src: DING, at: 0.4, pitch: 11, gain: -4, to: 1.4, fadeOut: 0.9 }
		]
	}
};
