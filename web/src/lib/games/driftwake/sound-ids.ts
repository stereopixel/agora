/** The sounds of Driftwake's own pack (`static/sfx/driftwake/`); shared ones are in `audio/ids.ts`. */
export const DRIFTWAKE_SOUNDS = [
	'driftwake.launch',
	'driftwake.done',
	'driftwake.failed',
	'driftwake.install',
	'driftwake.claim'
] as const;

export type DriftwakeSound = (typeof DRIFTWAKE_SOUNDS)[number];
