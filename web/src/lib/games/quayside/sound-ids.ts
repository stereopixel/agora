/** The sounds of Quayside's own pack (`static/sfx/quayside/`); shared ones are in `audio/ids.ts`. */
export const QUAYSIDE_SOUNDS = [
	'quayside.offer',
	'quayside.deal',
	'quayside.reveal',
	'quayside.year'
] as const;

export type QuaysideSound = (typeof QUAYSIDE_SOUNDS)[number];
