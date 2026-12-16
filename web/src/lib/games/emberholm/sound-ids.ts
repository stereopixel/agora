/** The sounds of Emberholm's own pack (`static/sfx/emberholm/`); shared ones are in `audio/ids.ts`. */
export const EMBERHOLM_SOUNDS = [
	'emberholm.road',
	'emberholm.settlement',
	'emberholm.city',
	'emberholm.harvest',
	'emberholm.honour',
	'emberholm.robber',
	'emberholm.fleet',
	'emberholm.palisade',
	'emberholm.guard',
	'emberholm.improve',
	'emberholm.metropolis',
	'emberholm.card',
	'emberholm.ship',
	'emberholm.reveal',
	'emberholm.landfall',
	'emberholm.corsair',
	'emberholm.cloth',
	'emberholm.stage',
	'emberholm.raid'
] as const;

export type EmberholmSound = (typeof EMBERHOLM_SOUNDS)[number];
