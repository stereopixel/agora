/**
 * Which pixel effects play for each beat on the board (docs/fx.md). Pure. Every one is decoration:
 * the beat and the log say what happened. Anchors are the board's tiles (`data-fx-cell` by place,
 * `data-fx-tile` by index), the followers' spots (`data-fx-spot`) and the drawn tile (`data-drawn`).
 * A follower sent out has no pixel effect: it drops onto its spot with a ripple in its colour
 * (`Floats`), so it never looks like a tile set down.
 */
import { pieceKey, type Piece } from '#lib/engine/marchwall.js';
import type { FxCall } from '#lib/fx/fx.js';
import type { Beat } from './beats.js';
import { TILE } from './px.js';

export const cellAt = (x: number, y: number) => `[data-fx-cell="${x},${y}"]`;
export const tileAt = (tile: number) => `[data-fx-tile="${tile}"]`;
export const spotAt = (tile: number, piece: Piece) => `[data-fx-spot="${tile}:${pieceKey(piece)}"]`;
export const DRAWN = '[data-drawn]';

/** At most this many tiles of one feature burst, close after one another. */
const BURSTS = 4;
const STAGGER = 70;

export function fxFor(beat: Beat): FxCall[] {
	switch (beat.kind) {
		case 'land':
			return [{ id: 'settle', at: cellAt(beat.x, beat.y), opts: { w: TILE } }];
		case 'send':
			// a follower drops onto its spot in its colour (`Floats`): nothing like a tile's dust
			return [];
		case 'score': {
			if (!beat.seats.length) return [];
			const tiles = [...new Set(beat.members.map((m) => m.tile))].slice(0, BURSTS);
			const out: FxCall[] = tiles.map((t, i) => ({
				id: 'burst',
				at: tileAt(t),
				delay: i * STAGGER
			}));
			const home = tiles.length * STAGGER + 300;
			beat.returned.forEach((f, i) =>
				out.push({ id: 'poof', at: tileAt(f.tile), delay: home + i * 90, seat: f.seat })
			);
			return out;
		}
		case 'discard':
			return [{ id: 'poof', at: DRAWN, delay: 60, seat: beat.seat }];
	}
}
