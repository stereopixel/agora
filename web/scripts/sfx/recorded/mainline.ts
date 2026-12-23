/**
 * The `mainline` pack, from recordings: a railway about 1900. Paper cards and tickets, iron wheels
 * over a rail joint for each carriage that rolls on (a step up the scale each), a clerk's stamp for a
 * ticket done, a pick on stone for a tunnel, a hammer for a station, a brass whistle for the longest
 * line. No casino chips: every sound is something at a station.
 */
import type { Recipe } from '../layers.js';

const BELL = 'pwl-bells/ding2.flac';

export const MAINLINE: Record<string, Recipe> = {
	// a train card drawn: paper sliding
	'mainline.card': [
		{ kind: 'ui', room: 0.05, layers: [{ src: 'rubberduck-100/paper_02.ogg', gain: -3, hp: 180 }] },
		{
			kind: 'ui',
			room: 0.05,
			layers: [{ src: 'rubberduck-100/paper_02.ogg', pitch: 2, gain: -4, hp: 200 }]
		}
	],
	// a carriage over a rail joint: iron on wood, twice, close together
	'mainline.train': {
		kind: 'world',
		room: 0.1,
		layers: [
			{
				src: 'rubberduck-wood-metal/hammer_02.ogg',
				to: 0.16,
				pitch: -5,
				gain: -5,
				lp: 3200,
				fadeOut: 0.08
			},
			{ src: 'rubberduck-100/wooden_02.ogg', gain: -5, lp: 1800 },
			{
				src: 'rubberduck-wood-metal/hammer_03.ogg',
				at: 0.075,
				to: 0.16,
				pitch: -7,
				gain: -9,
				lp: 2800,
				fadeOut: 0.08
			}
		]
	},
	// a point counted: a small clear bell
	'mainline.point': {
		kind: 'ui',
		room: 0.12,
		layers: [{ src: BELL, to: 0.5, pitch: 5, gain: -5, fadeOut: 0.35 }]
	},
	// the longest line: a horn, far down the track
	'mainline.whistle': {
		kind: 'hit',
		room: 0.4,
		layers: [
			{
				src: 'eldritch-grim-horns/horns-0-8s.flac',
				to: 1.1,
				pitch: 9,
				gain: -4,
				hp: 300,
				fadeIn: 0.03,
				fadeOut: 0.5
			},
			{
				src: 'eldritch-grim-horns/horns-0-8s.flac',
				to: 1.1,
				pitch: 13,
				gain: -7,
				hp: 400,
				fadeIn: 0.03,
				fadeOut: 0.5
			}
		]
	},
	// into the rock: a pick, and stones falling
	'mainline.tunnel': {
		kind: 'world',
		room: 0.35,
		layers: [
			{ src: 'rubberduck-wood-metal/hammer_01.ogg', pitch: -3, gain: -6, lp: 5000 },
			{ src: 'qubodup-impact/Stone.ogg', at: 0.05, gain: -3 }
		]
	},
	// it costs more, or it is missed: a dull knock
	'mainline.fail': {
		kind: 'world',
		room: 0.2,
		layers: [{ src: 'rubberduck-wood-metal/wood_hit_03.ogg', pitch: -6, gain: -3, lp: 1500 }]
	},
	// a station goes up: hammer on wood, twice
	'mainline.station': {
		kind: 'world',
		room: 0.18,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_hammer_01.ogg', gain: -4 },
			{ src: 'rubberduck-wood-metal/wood_hammer_02.ogg', at: 0.24, gain: -3 }
		]
	},
	// tickets off the pile
	'mainline.ticket': {
		kind: 'ui',
		room: 0.06,
		layers: [
			{ src: 'luckius-paper/crushed-2.flac', to: 0.32, gain: -6, hp: 500, fadeOut: 0.15 },
			{ src: 'rubberduck-100/paper_02.ogg', at: 0.05, gain: -5 }
		]
	},
	// a ticket done: the clerk's stamp, and the bell at the desk
	'mainline.stamp': {
		kind: 'world',
		room: 0.12,
		layers: [
			{ src: 'rubberduck-wood-metal/wood_slam_01.ogg', to: 0.25, gain: -5, lp: 2600, fadeOut: 0.1 },
			{ src: BELL, at: 0.06, to: 0.9, pitch: 0, gain: -8, fadeOut: 0.6 }
		]
	},
	// last round: the departure bell, three times
	'mainline.last': {
		kind: 'world',
		room: 0.25,
		layers: [0, 0.26, 0.52].map((at) => ({
			src: 'pwl-bells/ding4.flac',
			at,
			to: 0.9,
			gain: -4,
			fadeOut: 0.6
		}))
	}
};
