/** Each progress card's track (its deck), from the generated deck list. */
import { PROGRESS_DECK, type Progress, type Track } from '#lib/engine/ashfleet.js';

export const PROGRESS_TRACK = Object.fromEntries(
	PROGRESS_DECK.map((p) => [p.kind, p.track])
) as Record<Progress, Track>;
