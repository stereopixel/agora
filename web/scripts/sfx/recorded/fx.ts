/**
 * The `fx` pack: the sounds of the shared effects (`web/src/lib/fx`) and of the dice. Each is cut
 * so its hit lands at 0, the moment its effect's frame lands (`FxDef.sound` says when).
 */
import type { Layer, Recipe, Take } from '../layers.js';

const swish = (n: number, at: number, gain = 0, pitch = 0): Layer => ({
	src: `artisticdude-swishes/swish${n}.wav`,
	from: 0.01,
	at,
	gain,
	pitch,
	hp: 400
});

export const FX: Record<string, Recipe> = {
	// three claws raking 40 ms apart (the effect's STAGGER), over a tearing slice
	'fx.slash': [
		[1, 3, 4],
		[4, 5, 7],
		[3, 7, 1]
	].map(([a, b, c], i): Take => ({
		kind: 'hit',
		layers: [
			swish(a, 0, 0, 2),
			swish(b, 0.04, -2, 3),
			swish(c, 0.08, -4, 4),
			{
				src: i === 1 ? 'kenney-rpg/knifeSlice2.ogg' : 'kenney-rpg/knifeSlice.ogg',
				from: i === 1 ? 0 : 0.07,
				to: 0.4,
				at: 0.02,
				gain: -7,
				fadeOut: 0.15
			}
		]
	})),
	// six quick cuts 55 ms apart, then the big one at 0.37 s (dagger-flurry's EVERY and finisher)
	'fx.flurry': {
		kind: 'hit',
		layers: [
			...[0, 1, 2, 3, 4, 5].map((i) => swish([1, 3, 4, 5, 7, 3][i], i * 0.055, -6, 5)),
			swish(7, 0.37, 0, -1),
			{ src: 'rubberduck-rpg/blade_02.ogg', at: 0.38, gain: -6 }
		]
	},
	// a blow landing
	'fx.hit': [1, 2, 3, 6].map((n): Take => ({
		kind: 'hit',
		layers: [
			{
				src: `qubodup-hits/hit0${n}.flac`,
				from: { 1: 0.12, 2: 0.11, 3: 0.03, 6: 0.26 }[n],
				to: { 1: 0.55, 2: 0.7, 3: 0.5, 6: 0.65 }[n],
				fadeOut: 0.15
			}
		]
	})),
	// something heavy coming down: a wood slam over a low body
	'fx.thud': [1, 2].map((n): Take => ({
		kind: 'hit',
		room: 0.18,
		layers: [
			{ src: `rubberduck-wood-metal/wood_slam_0${n}.ogg`, lp: 6000 },
			{ src: 'rubberduck-breaking/bfh1_hit_02.ogg', to: 0.5, pitch: -4, gain: -2, fadeOut: 0.2 }
		]
	})),
	// pieces gone in a puff: cloth and air
	'fx.poof': [
		{
			kind: 'world',
			layers: [
				{ src: 'kenney-rpg/cloth2.ogg', from: 0.04, to: 0.4, gain: -2 },
				{ src: 'artisticdude-swishes/swish3.wav', pitch: -7, lp: 2500, gain: -3 }
			]
		},
		{
			kind: 'world',
			layers: [
				{ src: 'kenney-rpg/cloth1.ogg', from: 0.03, to: 0.35, gain: -2 },
				{ src: 'artisticdude-swishes/swish5.wav', pitch: -6, lp: 2500, gain: -3 }
			]
		}
	],
	// a beam of light: a rising shimmer
	'fx.shimmer': [1, 2].map((n): Take => ({
		kind: 'world',
		room: 0.25,
		layers: [{ src: `rubberduck-rpg/spell_0${n}.ogg`, fadeOut: 0.2 }]
	})),
	// the chest rattles, its lid kicks open at 0.8 s (chest-open's T_OPEN), and coins spill
	'fx.chest': {
		kind: 'world',
		layers: [
			{ src: 'oiboo-chest/open-chest.wav', to: 1.6, at: 0.17, fadeOut: 0.4 },
			{ src: 'rubberduck-rpg/item_coins_02.ogg', at: 1.05, gain: -3 }
		]
	},
	// a bomb: stone cracking over a deep thump
	'fx.boom': {
		kind: 'hit',
		room: 0.3,
		layers: [
			{ src: 'qubodup-impact/Stone.ogg' },
			{ src: 'rubberduck-breaking/bfh1_hit_02.ogg', pitch: -9, gain: 0 },
			{ src: 'rubberduck-breaking/bfh1_rock_breaking_01.ogg', at: 0.05, gain: -5 }
		]
	},
	// one die striking the table: single hits cut from wooden dice recordings
	'dice.clack': (
		[
			['kenney-casino/die-throw-1.ogg', 0.14],
			['kenney-casino/die-throw-2.ogg', 0.06],
			['kenney-casino/die-throw-3.ogg', 0.06],
			['kenney-casino/die-throw-4.ogg', 0.11],
			['wuzzy-dice/wood-die-1.flac', 0.09],
			['wuzzy-dice/wood-die-3.flac', 0.15]
		] as const
	).map(([src, on]): Take => ({
		kind: 'world',
		room: 0.06,
		layers: [{ src, from: on - 0.005, to: on + 0.09, fadeOut: 0.05 }]
	}))
};
