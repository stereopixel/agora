/**
 * The `quayside` pack, from recordings: harbour trading and building — an offer slid across the
 * counter with a light bell, a deal sealed with coins and ledger, sealed shops revealed together,
 * and the harbour bell tolling a new year.
 */
import type { Recipe, Take } from '../layers.js';

export const QUAYSIDE: Record<string, Recipe> = {
	// an offer slid across the counter: paper slide + light shop bell
	'quayside.offer': (
		[
			['card-slide-1', 7],
			['card-slide-2', 8],
			['card-slide-3', 6]
		] as const
	).map(([slide, pitch]): Take => ({
		kind: 'ui',
		room: 0.06,
		layers: [
			{ src: `kenney-casino/${slide}.ogg`, gain: -4, hp: 200 },
			{ src: 'pwl-bells/ding3.wav', at: 0.04, pitch, gain: -9, to: 0.35, fadeOut: 0.12 }
		]
	})),
	// a deal struck: ledger/wood stamp + coins changing hands
	'quayside.deal': (
		[
			['wooden_01', 0],
			['wooden_02', 1],
			['wooden_03', -1]
		] as const
	).map(([wood, pitch]): Take => ({
		kind: 'world',
		room: 0.08,
		layers: [
			{ src: `rubberduck-100/${wood}.ogg`, pitch: pitch - 2, gain: -4, lp: 5500 },
			{ src: 'kenney-rpg/handleCoins.ogg', at: 0.05, pitch, gain: -2, hp: 300, fadeOut: 0.12 }
		]
	})),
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
	}
};
