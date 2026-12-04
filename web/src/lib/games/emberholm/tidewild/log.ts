/** Tidewild's lines in the table's log. */
import { TERRAIN_NAMES, countsText, type Terrain } from '#lib/engine/emberholm.js';
import type { TideEvent } from '#lib/engine/tidewild.js';

export function tideText(
	e: TideEvent,
	ctx: { who: (seat: number) => string; me: number; terrain: Terrain[] }
): string | null {
	const { who, me } = ctx;
	switch (e.type) {
		case 'ship':
			return `${who(e.seat)} built a ship.`;
		case 'moved':
			return `${who(e.seat)} sailed a ship.`;
		case 'corsair':
			return `${who(e.seat)} sent the corsair out.`;
		case 'picked':
			return `${who(e.seat)} took ${countsText(e.took)}.`;
		case 'revealed':
			return e.terrain === 'sea'
				? 'The mist lifts: open sea.'
				: `The mist lifts: ${TERRAIN_NAMES[e.terrain].toLowerCase()}${e.token ? ` (${e.token})` : ''}.`;
		case 'cloth':
			return `${who(e.seat)} wove ${e.n} cloth.`;
		case 'rescued':
			return `${who(e.seat)} brought kin home.`;
		case 'stage':
			return `${who(e.seat)} built stage ${e.stage} of the works.`;
		case 'raided':
			return e.left
				? `${who(e.seat)} raided a keep: ${e.left} ${e.left === 1 ? 'wall stands' : 'walls stand'}.`
				: `${who(e.seat)} ${e.seat === me ? 'take' : 'takes'} a keep.`;
		case 'landfall':
			return `${who(e.seat)} ${e.seat === me ? 'make' : 'makes'} landfall on a new island: ${e.points} ${e.points === 1 ? 'point' : 'points'}.`;
	}
	return null;
}
