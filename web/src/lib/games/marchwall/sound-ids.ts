/** The sounds of Marchwall's own pack (`static/sfx/marchwall/`); shared ones are in `audio/ids.ts`. */
export const MARCHWALL_SOUNDS = [
	'marchwall.tile',
	'marchwall.turn',
	'marchwall.follower',
	'marchwall.home',
	'marchwall.point',
	'marchwall.town',
	'marchwall.road',
	'marchwall.priory',
	'marchwall.field',
	'marchwall.discard'
] as const;

export type MarchwallSound = (typeof MARCHWALL_SOUNDS)[number];
