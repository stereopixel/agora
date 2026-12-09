/**
 * The `briarwood` pack, from recordings: the woods' own sounds. What the shared effects already
 * sound (claws, hits, puffs, chimes) lives in the `fx` pack.
 */
import type { Recipe, Take } from '../layers.js';

export const BRIARWOOD: Record<string, Recipe> = {
	// two steps through leaf litter
	'briarwood.march': (
		[
			['kenney-rpg/footstep00.ogg', 'kenney-rpg/footstep01.ogg', 'tinyworlds-steps/leaves01.ogg'],
			['kenney-rpg/footstep02.ogg', 'kenney-rpg/footstep03.ogg', 'tinyworlds-steps/leaves02.ogg'],
			['kenney-rpg/footstep01.ogg', 'kenney-rpg/footstep02.ogg', 'tinyworlds-steps/mud02.ogg']
		] as const
	).map(([a, b, leaves]): Take => ({
		kind: 'world',
		room: 0.05,
		layers: [
			{ src: a, to: 0.22, lp: 5000, gain: -4 },
			{ src: b, to: 0.22, at: 0.2, lp: 5000, gain: -6 },
			{ src: leaves, at: 0.02, hp: 300, gain: 4 }
		]
	})),
	// timber knocked together: two mallet blows and a nail
	'briarwood.build': [
		{
			kind: 'world',
			layers: [
				{ src: 'rubberduck-wood-metal/wood_hammer_01.ogg' },
				{ src: 'rubberduck-wood-metal/wood_hammer_02.ogg', at: 0.26, gain: -2 },
				{ src: 'rubberduck-wood-metal/hammer_04.ogg', at: 0.5, gain: -8, lp: 7000 }
			]
		},
		{
			kind: 'world',
			layers: [
				{ src: 'rubberduck-wood-metal/wood_hammer_02.ogg' },
				{ src: 'rubberduck-wood-metal/wood_hammer_01.ogg', at: 0.24, gain: -3 },
				{ src: 'rubberduck-wood-metal/hammer_01.ogg', to: 0.3, at: 0.46, gain: -9, lp: 7000 }
			]
		}
	],
	// blades meeting (only heard when the battle's effects are off)
	'briarwood.clash': (
		[
			[1, 0.15, 0.8],
			[2, 0.03, 0.4],
			[3, 0.1, 0.62],
			[4, 0.04, 0.4]
		] as const
	).map(([n, from, to]): Take => ({
		kind: 'hit',
		layers: [{ src: `starninjas-swords/clash${n}.ogg`, from, to, gain: -2, fadeOut: 0.15 }]
	})),
	// a branch snapping in the undergrowth
	'briarwood.ambush': (
		[
			[1, 0.17],
			[2, 0.13],
			[4, 0.21]
		] as const
	).map(([n, from]): Take => ({
		kind: 'hit',
		room: 0.15,
		layers: [{ src: `qubodup-wood/crack0${n}.flac`, from, to: from + 0.45, fadeOut: 0.2 }]
	})),
	// a horn call
	'briarwood.decree': {
		kind: 'world',
		room: 0.25,
		layers: [
			{ src: 'eldritch-grim-horns/horns-0-8s.flac', from: 0.4, to: 2.9, fadeIn: 0.05, fadeOut: 0.8 }
		]
	},
	// the woods rising up: a crowd's roar over a stamp
	'briarwood.uprising': {
		kind: 'hit',
		room: 0.2,
		layers: [
			{ src: 'starninjas-crowd/crowd-0-6s.flac', from: 0.3, to: 2.4, fadeIn: 0.12, fadeOut: 0.9 },
			{ src: 'rubberduck-wood-metal/wood_slam_02.ogg', gain: -3, lp: 4000, pitch: -3 },
			{ src: 'rubberduck-rpg/creature_roar_01.ogg', at: 0.05, gain: -10, lp: 1500 }
		]
	},
	// something turned up in the ruins: a rustle, then a glint
	'briarwood.find': {
		kind: 'world',
		room: 0.2,
		layers: [
			{ src: 'kenney-rpg/cloth1.ogg', to: 0.45, gain: -3, fadeOut: 0.12 },
			{ src: 'rubberduck-rpg/item_gem_04.ogg', at: 0.22, gain: -2 }
		]
	},
	// a fall from grace: something dropped, low and heavy
	'briarwood.fall': {
		kind: 'world',
		room: 0.25,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_falling_01.ogg', lp: 3000, pitch: -3 },
			{ src: 'rubberduck-breaking/bfh1_hit_02.ogg', at: 0.02, pitch: -6, gain: -4 }
		]
	}
};
