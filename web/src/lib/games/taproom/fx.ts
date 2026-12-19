/**
 * Which pixel effects play at a Taproom table (docs/fx.md). Pure: changes between two public
 * views map to board- or seat-anchored effects (`[data-fx-tile]`, `[data-fx-table]`,
 * `[data-mat-seat]`).
 */
import type { PublicView, Tile } from '#lib/engine/taproom.js';
import type { FxCall } from '#lib/fx/fx.js';

export const tileAt = (tile: Tile) => `[data-fx-tile="${tile}"]`;
export const tableAt = (index: number) => `[data-fx-table="${index}"]`;
export const seatAt = (seat: number) => `[data-mat-seat="${seat}"]`;

const TILES: Tile[] = [
	'tables',
	'server',
	'cashbox',
	'monk',
	'dishwasher',
	'safe',
	'barrel',
	'brewer',
	'storage'
];

const PANEL_PX = 1;

export type FxView = Pick<PublicView, 'turn' | 'phase' | 'serving' | 'players'>;

/** Effects for what changed between two views on `shown` seat's board and all seat panels. */
export function fxForDiff(was: FxView | null, now: FxView, shown: number): FxCall[] {
	if (!was || now.turn < was.turn) return [];
	const out: FxCall[] = [];

	now.players.forEach((p, seat) => {
		const prev = was.players[seat];
		if (!prev) return;

		// 1. Newly flipped equipment tiles burst on the tile (if viewing that seat) + panel beam.
		p.upgraded.forEach((up, i) => {
			if (up && !prev.upgraded[i]) {
				const tile = TILES[i];
				if (seat === shown && tile) {
					out.push({ id: 'burst', at: tileAt(tile), seat, delay: 0 });
				}
				out.push({ id: 'beam', at: seatAt(seat), seat, px: PANEL_PX, delay: 120 });
			}
		});

		// 2. Monastery progress sparks on the seat panel (and Monk tile if viewing that seat).
		if (p.monastery !== prev.monastery) {
			if (seat === shown) {
				out.push({ id: 'spark', at: tileAt('monk'), seat, delay: 0 });
			}
			out.push({ id: 'spark', at: seatAt(seat), seat, px: PANEL_PX, delay: 80 });
		}

		// 3. Dice placed on spaces settle quietly on the board being viewed.
		if (seat === shown && now.turn === was.turn) {
			for (const d of p.dice) {
				if (!d.at) continue;
				const old = prev.dice.find((o) => o.id === d.id);
				if (old && !old.at) {
					const at = d.at.type === 'table' ? tableAt(d.at.index) : tileAt(d.at.type as Tile);
					out.push({ id: 'settle', at, seat: d.white ? undefined : seat, delay: 0 });
				}
			}
		}

		// 4. Earning Thalers or Beer during Serve sparks on the serving seat's panel.
		if (now.phase === 'serve' && now.serving === seat) {
			if (p.thalers > prev.thalers || p.beer > prev.beer) {
				out.push({ id: 'spark', at: seatAt(seat), seat, px: PANEL_PX, delay: 0 });
			}
		}
	});

	return out;
}
