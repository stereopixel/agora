/**
 * The `ui` pack, from recordings: what every table shares. Interface sounds are small and soft
 * (class `ui`); cards, dice, pieces and coins are things on the table (class `world`).
 */
import type { Recipe, Take } from '../layers.js';

const tap = (src: string): Take => ({ kind: 'ui', room: 0.04, layers: [{ src, hp: 300 }] });

export const UI: Record<string, Recipe> = {
	'ui.tap': ['click_002', 'click_003', 'click_005'].map((n) => tap(`kenney-interface/${n}.ogg`)),
	// a wooden knock with a small glass tink on top
	'ui.confirm': {
		kind: 'ui',
		layers: [
			{ src: 'rubberduck-rpg/item_wood_03.ogg', to: 0.28, hp: 250, gain: -3 },
			{ src: 'kenney-interface/glass_001.ogg', at: 0.015, gain: -8 }
		]
	},
	'ui.cancel': { kind: 'ui', layers: [{ src: 'kenney-interface/back_002.ogg', hp: 200 }] },
	'ui.error': {
		kind: 'ui',
		layers: [{ src: 'kenney-interface/error_006.ogg', from: 0.01, to: 0.3 }]
	},
	// your turn: one stroke of a small bell
	'ui.turn': {
		kind: 'ui',
		room: 0.2,
		layers: [{ src: 'pwl-bells/ding3.wav', from: 0.05, to: 1.4, fadeOut: 0.6 }]
	},
	'ui.notice': { kind: 'ui', layers: [{ src: 'kenney-interface/glass_003.ogg' }] },
	// pizzicato strings: up for a win, down for a loss
	'ui.win': { kind: 'world', room: 0.18, layers: [{ src: 'kenney-jingles/PIZZA02.ogg' }] },
	'ui.lose': { kind: 'ui', room: 0.18, layers: [{ src: 'kenney-jingles/PIZZA01.ogg' }] },
	'card.deal': [1, 2, 3, 4].map((n) => ({
		kind: 'world',
		layers: [{ src: `kenney-casino/card-slide-${n}.ogg`, to: 0.5, fadeOut: 0.08 }]
	})),
	'card.flip': [1, 2, 4].map((n) => ({
		kind: 'world',
		layers: [{ src: `kenney-casino/card-place-${n}.ogg`, to: 0.45, fadeOut: 0.08 }]
	})),
	'card.move': [1, 3, 4].map((n) => ({
		kind: 'world',
		layers: [{ src: `kenney-casino/card-shove-${n}.ogg`, to: 0.6, fadeOut: 0.12 }]
	})),
	// a handful of dice on a table, for games that roll without the dice effect
	'dice.roll': [1, 2, 3].map((n) => ({
		kind: 'world',
		layers: [{ src: `kenney-casino/dice-throw-${n}.ogg` }]
	})),
	// a wooden piece set down on the board
	'piece.place': [
		{
			kind: 'world',
			layers: [{ src: 'rubberduck-wood-metal/wood_hit_01.ogg', to: 0.25, lp: 5000, pitch: 3 }]
		},
		{
			kind: 'world',
			layers: [{ src: 'rubberduck-wood-metal/wood_hit_03.ogg', to: 0.25, lp: 5000, pitch: 2 }]
		},
		{
			kind: 'world',
			layers: [{ src: 'rubberduck-rpg/item_wood_02.ogg', from: 0.09, to: 0.3, lp: 6000 }]
		}
	],
	coin: [1, 2, 3].map((n) => ({
		kind: 'world',
		layers: [{ src: `rubberduck-rpg/item_coins_0${n}.ogg`, to: 0.5, fadeOut: 0.1 }]
	}))
};
