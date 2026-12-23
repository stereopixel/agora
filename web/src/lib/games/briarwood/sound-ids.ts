/** The sounds of Briarwood's own pack (`static/sfx/briarwood/`); shared ones are in `audio/ids.ts`. */
export const BRIARWOOD_SOUNDS = [
	'briarwood.march',
	'briarwood.build',
	'briarwood.clash',
	'briarwood.ambush',
	'briarwood.decree',
	'briarwood.uprising',
	'briarwood.find',
	'briarwood.fall',
	'briarwood.page',
	'briarwood.craft',
	'briarwood.set',
	'briarwood.point',
	'briarwood.horn'
] as const;

export type BriarwoodSound = (typeof BRIARWOOD_SOUNDS)[number];
