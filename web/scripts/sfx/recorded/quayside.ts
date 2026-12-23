/**
 * The `quayside` pack, from recordings: a merchant town's paperwork and trade. A deed laid down
 * and stamped, a shop's sign set down and tapped in, the shop door's bell for an offer, a
 * handshake and coins for a deal, a crumpled offer for a refusal, the bell rising as a business
 * grows, coins counted up a scale as income comes in (`quayside.tick`, pitched by `countUp`), the
 * till's bell on a big sum, and the harbour bell for a new year. Chosen by ear (M17 stage 2e).
 */
import type { Layer, Recipe } from '../layers.js';

const DING = 'pwl-bells/ding2.flac';

/** Rising notes of the shop bell, `gap` seconds apart (semitones from the bell's own note). */
const chime = (steps: number[], gap: number): Recipe => ({
	kind: 'world',
	room: 0.18,
	layers: steps.map((pitch, i): Layer => ({
		src: DING,
		at: i * gap,
		pitch,
		gain: -4,
		to: 0.6,
		fadeOut: 0.3
	}))
});

export const QUAYSIDE: Record<string, Recipe> = {
	// an offer comes in: the shop door's bell, two notes
	'quayside.offer': {
		kind: 'ui',
		room: 0.15,
		layers: [
			{ src: DING, pitch: 7, gain: -3, to: 0.7, fadeOut: 0.35 },
			{ src: DING, at: 0.11, pitch: 10, gain: -7, to: 0.6, fadeOut: 0.3 }
		]
	},
	// a deal struck: a handshake, coins changing hands, a bright click
	'quayside.deal': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'kenney-rpg/cloth1.ogg', gain: -8, hp: 250 },
			{ src: 'kenney-rpg/handleCoins.ogg', at: 0.07, gain: -2, hp: 300, to: 0.6, fadeOut: 0.15 },
			{ src: 'kenney-interface/confirmation_001.ogg', at: 0.28, gain: -9 }
		]
	},
	// sealed shops revealed together: cloth/awning unfurl + double tile snap
	'quayside.reveal': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'kenney-rpg/cloth1.ogg', gain: -5, hp: 250 },
			{ src: 'kenney-casino/card-shove-1.ogg', at: 0.04, gain: -4, hp: 200 },
			{ src: 'rubberduck-100/wooden_02.ogg', at: 0.09, pitch: 2, gain: -3, lp: 6000 }
		]
	},
	// a new year begins: deep brass harbour bell
	'quayside.year': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'pwl-bells/ding3.wav', pitch: -8, gain: -2, fadeOut: 0.7 },
			{ src: 'rubberduck-100/gong_02.ogg', at: 0.02, pitch: -5, gain: -11, lp: 2400, fadeOut: 0.6 }
		]
	},
	// a deed kept: the paper laid down, then stamped
	'quayside.deed': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'rubberduck-100/paper_02.ogg', gain: -5, hp: 300 },
			{ src: 'rubberduck-wood-metal/wood_hit_03.ogg', at: 0.13, pitch: -6, gain: -3, lp: 2200 },
			{ src: 'kenney-rpg/bookPlace1.ogg', at: 0.13, gain: -8, hp: 150 }
		]
	},
	// a shop built: its sign set down, two hammer taps
	'quayside.build': {
		kind: 'world',
		room: 0.1,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_close_01.ogg', gain: -3, lp: 6000 },
			{ src: 'rubberduck-wood-metal/hammer_02.ogg', at: 0.24, pitch: 2, gain: -8, lp: 7000 },
			{ src: 'rubberduck-wood-metal/hammer_03.ogg', at: 0.4, pitch: 3, gain: -9, lp: 7000 }
		]
	},
	// your offer turned down: paper crumpled, two falling notes
	'quayside.refused': {
		kind: 'ui',
		room: 0.1,
		layers: [
			{ src: 'luckius-paper/crushed-2.flac', to: 0.45, gain: -6, hp: 250, fadeOut: 0.12 },
			{ src: DING, at: 0.04, pitch: -10, gain: -5, to: 0.3, fadeOut: 0.12, lp: 3000 },
			{ src: DING, at: 0.2, pitch: -14, gain: -5, to: 0.45, fadeOut: 0.25, lp: 2500 }
		]
	},
	// a business grows: two rising notes; complete: four
	'quayside.grow': chime([-5, -1], 0.09),
	'quayside.done': chime([-5, -1, 2, 7], 0.08),
	// one tick of income counting up: a coin and the bell, pitched up a scale at play time
	'quayside.tick': {
		kind: 'ui',
		room: 0.1,
		layers: [
			{ src: 'starninjas-coins/coin-1.ogg', gain: -8, to: 0.12, fadeOut: 0.04, hp: 500 },
			{ src: DING, pitch: -9, gain: -6, to: 0.22, fadeOut: 0.12 }
		]
	},
	// the till's bell and a handful of coins: a big sum paid
	'quayside.till': {
		kind: 'world',
		room: 0.14,
		layers: [
			{ src: 'pwl-bells/ding4.flac', pitch: 5, gain: -6, to: 1, fadeOut: 0.5 },
			{ src: 'kenney-rpg/handleCoins.ogg', gain: -6, hp: 400, to: 0.5, fadeOut: 0.15 }
		]
	}
};
