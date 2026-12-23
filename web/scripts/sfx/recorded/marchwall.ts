/**
 * The `marchwall` pack, from recordings: wooden tiles and pieces on a table, and the land the
 * tiles make (a town's fanfare, a road's steps, a priory's deep bell, a field's sheep). Points are
 * counted on a small bell that climbs; followers walk home on gravel.
 */
import type { Recipe, Take } from '../layers.js';

export const MARCHWALL: Record<string, Recipe> = {
	// a thick wooden tile set down on the table: a card's slap under a knock of wood
	'marchwall.tile': (
		[
			['wooden_01', 'card-place-1', 0],
			['wooden_02', 'card-place-2', -1],
			['wooden_03', 'card-place-4', 1]
		] as const
	).map(([wood, card, pitch]): Take => ({
		kind: 'world',
		room: 0.06,
		layers: [
			{ src: `kenney-casino/${card}.ogg`, gain: -6, hp: 200 },
			{ src: `rubberduck-100/${wood}.ogg`, at: 0.01, pitch: pitch - 3, lp: 6000 }
		]
	})),
	// a small wooden figure stood up: a light knock
	'marchwall.follower': ([3, 5, 1] as const).map((pitch): Take => ({
		kind: 'world',
		room: 0.05,
		layers: [{ src: 'qubodup-impact/Wood.ogg', to: 0.3, pitch, fadeOut: 0.08, hp: 300 }]
	})),
	// a tile turned in the hand: its edge brushes the table
	'marchwall.turn': {
		kind: 'ui',
		layers: [
			{ src: 'rubberduck-100/wooden_02.ogg', to: 0.16, fadeOut: 0.08, pitch: 4, gain: -10, hp: 400 }
		]
	},
	// one point counted: a small warm bell; the story climbs it
	'marchwall.point': {
		kind: 'world',
		room: 0.12,
		layers: [{ src: 'pwl-bells/ding2.flac', pitch: -5, gain: -8, to: 0.4, fadeOut: 0.28 }]
	},
	// followers off home: two steps on gravel
	'marchwall.home': {
		kind: 'world',
		room: 0.08,
		layers: [{ src: 'tinyworlds-steps/gravel.ogg', to: 0.62, fadeOut: 0.12, gain: -5 }]
	},
	// a town walled in: the first second of a fanfare from its walls (the second in the file)
	'marchwall.town': {
		kind: 'world',
		room: 0.04,
		layers: [
			{ src: 'spring-fanfares/fanfares.ogg', from: 13.72, to: 14.72, gain: -3, fadeOut: 0.3 }
		]
	},
	// a road finished: a few steps on gravel
	'marchwall.road': {
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: 'tinyworlds-steps/gravel.ogg', to: 0.35, fadeOut: 0.05 },
			{ src: 'tinyworlds-steps/gravel.ogg', from: 0.35, at: 0.3, gain: -2 }
		]
	},
	// a priory complete: one deep bell
	'marchwall.priory': {
		kind: 'world',
		room: 0.4,
		layers: [
			{ src: 'pwl-bells/ding3.wav', pitch: -12, fadeOut: 0.8 },
			{ src: 'rubberduck-100/gong_02.ogg', pitch: -7, gain: -10, lp: 2500 }
		]
	},
	// fields at the end: sheep in the pasture
	'marchwall.field': {
		kind: 'world',
		room: 0.15,
		layers: [
			{ src: 'antumdeluge-sheep/sheep_baa.flac', hp: 150 },
			{ src: 'antumdeluge-sheep/sheep_baa.flac', at: 0.7, pitch: 3, gain: -7, hp: 150 }
		]
	},
	// a tile that fits nowhere slid back into the box
	'marchwall.discard': {
		kind: 'ui',
		layers: [{ src: 'kenney-casino/card-shove-1.ogg', fadeOut: 0.15 }]
	}
};
