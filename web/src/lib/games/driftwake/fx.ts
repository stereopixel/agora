/**
 * Which pixel effects play at a Driftwake table (docs/fx.md). Pure: new public events map to
 * board- or seat-anchored effects (`[data-fx-now]`, `[data-fx-seat]`, `[data-mat-seat]`).
 * Effects are marked `quiet: true` because Driftwake's own event cues already sound them.
 */
import type { Event } from '#lib/engine/driftwake.js';
import type { FxCall } from '#lib/fx/fx.js';

export const nowAt = () => '[data-fx-now]';
export const runSeatAt = (seat: number) => `[data-fx-seat="${seat}"]`;
export const seatAt = (seat: number) => `[data-mat-seat="${seat}"]`;

const PANEL_PX = 1;
/** Skip bursts when catching up a large backlog (reconnect / fast-forward). */
export const FX_BACKLOG = 8;

export function fxOfEvents(events: Event[]): FxCall[] {
	if (!events.length || events.length > FX_BACKLOG) return [];
	const out: FxCall[] = [];
	for (const e of events) {
		switch (e.type) {
			case 'launched':
				out.push({ id: 'beam', at: nowAt(), delay: 0, quiet: true });
				break;
			case 'played':
			case 'hired':
				out.push({ id: 'settle', at: runSeatAt(e.seat), seat: e.seat, delay: 0, quiet: true });
				break;
			case 'done':
				out.push({
					id: e.success ? 'burst' : 'blast',
					at: nowAt(),
					delay: 0,
					quiet: true
				});
				break;
			case 'paid':
				if (e.prestige > 0 || e.credits > 0) {
					out.push({
						id: e.prestige > 0 ? 'beam' : 'spark',
						at: seatAt(e.seat),
						seat: e.seat,
						px: PANEL_PX,
						delay: 80,
						quiet: true
					});
				}
				break;
			case 'hazard':
				if (e.lost > 0) {
					out.push({
						id: 'thud',
						at: runSeatAt(e.seat),
						seat: e.seat,
						delay: 0,
						quiet: true
					});
				}
				break;
			case 'installed':
				out.push({
					id: 'spark',
					at: seatAt(e.seat),
					seat: e.seat,
					px: PANEL_PX,
					delay: 0,
					quiet: true
				});
				break;
			case 'claimed':
				out.push({
					id: 'burst',
					at: seatAt(e.seat),
					seat: e.seat,
					px: PANEL_PX,
					delay: 0,
					quiet: true
				});
				break;
		}
	}
	return out;
}
