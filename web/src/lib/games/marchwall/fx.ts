/**
 * Which pixel effects play for each beat on the board (docs/fx.md). Pure. Every one is decoration:
 * the beat and the log say what happened. Anchors are the board's tiles (`data-fx-cell` by place),
 * the scored feature's own spots and its followers going home (`data-fx-burst`, `data-fx-home`,
 * drawn by `Floats` for the beat) and the drawn tile (`data-drawn`). A follower sent out has no
 * pixel effect: it drops onto its spot with a ripple in its colour (`Floats`), so it never looks
 * like a tile set down.
 */
import type { FxCall } from '#lib/fx/fx.js';
import { burstCount, liftAt, type Beat } from './beats.js';
import { TILE } from './px.js';

export const cellAt = (x: number, y: number) => `[data-fx-cell="${x},${y}"]`;
/** The `i`th spot of a scored feature that bursts (`burstSpots`). */
export const burstAt = (i: number) => `[data-fx-burst="${i}"]`;
/** Where the `i`th follower going home stands (`returned[i]`). */
export const homeAt = (i: number) => `[data-fx-home="${i}"]`;
export const DRAWN = '[data-drawn]';

/** The bursts of one feature follow one another this closely, in ms. */
const STAGGER = 70;
/** And its followers' smoke, as they lift off together. */
const HOME_STAGGER = 40;

export function fxFor(beat: Beat): FxCall[] {
	switch (beat.kind) {
		case 'land':
			return [{ id: 'settle', at: cellAt(beat.x, beat.y), opts: { w: TILE } }];
		case 'send':
			// a follower drops onto its spot in its colour (`Floats`): nothing like a tile's dust
			return [];
		case 'score': {
			if (!beat.seats.length) return [];
			const out: FxCall[] = Array.from({ length: burstCount(beat.members) }, (_, i) => ({
				id: 'burst',
				at: burstAt(i),
				delay: i * STAGGER
			}));
			// the smoke comes as the followers lift off (`Floats`), on the one clock
			const lift = liftAt(beat.seats.length);
			beat.returned.forEach((f, i) =>
				out.push({ id: 'poof', at: homeAt(i), delay: lift + i * HOME_STAGGER, seat: f.seat })
			);
			return out;
		}
		case 'discard':
			return [{ id: 'poof', at: DRAWN, delay: 60, seat: beat.seat }];
	}
}
