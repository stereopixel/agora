/**
 * Briarwood's seat panels (M16 `SeatPanel`, `design/table/panel.ts`): buildings on a track and Dusk
 * draws are left to the tracks and the faction card, which show them with their meaning.
 */
import type { Mat } from '#lib/design/table/mat.js';
import { panelOf } from '#lib/design/table/panel.js';

/** Shown by the tracks under the numbers, or on the faction card. */
export const ELSEWHERE: ReadonlySet<string> = new Set(['mill', 'workshop', 'lodge', 'draws']);

export const seatPanel = (mat: Mat) => panelOf(mat, ELSEWHERE);
