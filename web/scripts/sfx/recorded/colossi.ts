/**
 * The `colossi` pack, from recordings: a building site under open sky. Stone set on stone for a
 * building, a great block hauled into place for a stage, cards and coins as they are, bronze for the
 * armies, a gong for a new age. A point is a small bell, a step up the scale each.
 */
import type { Recipe, Take } from '../layers.js';

const FANFARE = 'spring-fanfares/fanfares.ogg';

export const COLOSSI: Record<string, Recipe> = {
	// everyone turns their card over: a sweep of stiff paper
	'colossi.reveal': [0, 2].map((pitch): Take => ({
		kind: 'ui',
		room: 0.06,
		layers: [0, 0.07, 0.13].map((at, i) => ({
			src: 'rubberduck-100/paper_02.ogg',
			at,
			pitch: pitch + i,
			gain: -5 - i,
			hp: 180
		}))
	})),
	// a building stands: a mason's mallet, then the stone comes to rest
	'colossi.build': [0, -2, 2].map((pitch): Take => ({
		kind: 'world',
		room: 0.14,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_hammer_01.ogg', pitch, gain: -6 },
			{ src: 'qubodup-impact/Stone.ogg', at: 0.16, pitch, gain: -3 }
		]
	})),
	// a stage of a monument: a great block dragged and dropped, and a bell for it
	'colossi.raise': {
		kind: 'hit',
		room: 0.3,
		layers: [
			{
				src: 'rubberduck-breaking/bfh1_rock_breaking_01.ogg',
				to: 0.6,
				pitch: -4,
				gain: -9,
				lp: 2600
			},
			{ src: 'qubodup-impact/Stone.ogg', at: 0.34, pitch: -6, gain: -2 },
			{ src: 'pwl-bells/ding3.wav', at: 0.42, pitch: -10, gain: -10, fadeOut: 0.8 }
		]
	},
	// a card sold or laid aside
	'colossi.card': {
		kind: 'ui',
		room: 0.05,
		layers: [{ src: 'rubberduck-100/paper_02.ogg', gain: -3, hp: 180 }]
	},
	// one coin into the chest, a note higher each
	'colossi.coin': {
		kind: 'ui',
		room: 0.08,
		layers: [{ src: 'starninjas-coins/coin-1.ogg', gain: -4, to: 0.5, fadeOut: 0.25 }]
	},
	// a new age: a gong, far off
	'colossi.age': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'rubberduck-100/gong_02.ogg', pitch: -5, gain: -3, fadeOut: 0.9 },
			{ src: 'pwl-bells/ding4.flac', at: 0.08, pitch: -12, gain: -12, fadeOut: 0.8 }
		]
	},
	// two armies meet: bronze on bronze
	'colossi.war': ([1, 2, 4] as const).map((n): Take => ({
		kind: 'hit',
		room: 0.2,
		layers: [
			{ src: `starninjas-swords/clash${n}.ogg`, to: 0.5, pitch: -3, gain: -4, fadeOut: 0.2 },
			{ src: 'rubberduck-breaking/bfh1_hit_02.ogg', pitch: -3, gain: -9, lp: 1800 }
		]
	})),
	// a conflict won: two brass notes
	'colossi.victory': {
		kind: 'world',
		room: 0.2,
		layers: [{ src: FANFARE, from: 13.72, to: 14.6, gain: -4, fadeOut: 0.3 }]
	},
	// a conflict lost: a shield dropped
	'colossi.defeat': {
		kind: 'world',
		room: 0.2,
		layers: [{ src: 'rubberduck-wood-metal/wood_hit_03.ogg', pitch: -6, gain: -3, lp: 1500 }]
	},
	// points written on the sheet
	'colossi.point': {
		kind: 'ui',
		room: 0.12,
		layers: [{ src: 'pwl-bells/ding2.flac', to: 0.5, pitch: 5, gain: -5, fadeOut: 0.35 }]
	}
};
