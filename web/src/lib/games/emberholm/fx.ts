/**
 * Which pixel effects play for Emberholm's events on the board (docs/fx.md). Pure. Every one is
 * decoration: the beats and the log say what happened. Anchors are the painted island's own parts
 * (`PaintedIsland`: `data-fx-hex`, `data-fx-corner`, `data-fx-side`), measured live, so an effect
 * stays on its corner while the board pans; and the seats' panels (`data-mat-seat`).
 *
 * They're quiet: `eventCues` sounds each of these events with Emberholm's own recorded cue.
 *
 * Production has no effect here: the hexes that paid glow and the goods fly to the panels (the
 * `produce` beat). Ashfleet's pieces settle the same way (`ashFx`), and Tidewild's (`tideFx`).
 */
import type { FxCall } from '#lib/fx/fx.js';
import type { Event } from '#lib/engine/emberholm.js';
import type { AshEvent } from '#lib/engine/ashfleet.js';
import type { TideEvent } from '#lib/engine/tidewild.js';

export const hexAt = (i: number) => `[data-fx-hex="${i}"]`;
export const cornerAt = (i: number) => `[data-fx-corner="${i}"]`;
export const sideAt = (i: number) => `[data-fx-side="${i}"]`;
export const seatAt = (s: number) => `[data-mat-seat="${s}"]`;

export function fxOfEvents(events: readonly Event[]): FxCall[] {
	const out: FxCall[] = [];
	for (const e of events) {
		switch (e.type) {
			case 'built':
				// a little dust squeezed from under the piece, sized to it (the anchors are 24 art
				// pixels wide): the piece and its sound say the rest, so nothing flashes
				out.push({
					id: 'settle',
					at: e.piece === 'road' ? sideAt(e.at) : cornerAt(e.at),
					opts: { w: { road: 22, settlement: 28, city: 34 }[e.piece] ?? 28 }
				});
				break;
			case 'robber':
				out.push({ id: 'thud', at: hexAt(e.hex) });
				break;
			case 'took':
				if (e.got) out.push({ id: 'poof', at: seatAt(e.from), seat: e.from, delay: 250 });
				break;
			case 'bonus':
				if (e.seat !== null) out.push({ id: 'beam', at: seatAt(e.seat), seat: e.seat });
				break;
			case 'won':
				out.push({ id: 'burst', at: seatAt(e.seat) });
				break;
			case 'ash':
				out.push(...ashFx(e.event));
				break;
			case 'tide':
				out.push(...tideFx(e.event));
				break;
		}
	}
	return out.map((c) => ({ ...c, quiet: true }));
}

/** Dust under a piece set on a corner, sized to it (24 art pixels to the anchor's width). */
const dust = (corner: number, w = 24): FxCall => ({
	id: 'settle',
	at: cornerAt(corner),
	opts: { w }
});

/**
 * Ashfleet on the board: a little dust where a guard, palisade or metropolis is set down, a thud
 * where the fleet pillages a city, and the Shield rising on its winner's panel.
 */
export function ashFx(e: AshEvent): FxCall[] {
	switch (e.type) {
		case 'raised':
		case 'promoted':
			return [dust(e.at)];
		case 'moved':
			return [dust(e.to)];
		case 'displaced':
			return e.to === null ? [] : [dust(e.to)];
		case 'palisade':
			return [dust(e.at, 34)];
		case 'metropolis':
			return [dust(e.at, 38)];
		case 'pillaged':
			return [{ id: 'thud', at: cornerAt(e.at) }];
		case 'shield':
			return [{ id: 'beam', at: seatAt(e.seat), seat: e.seat }];
		case 'factor':
			return [{ id: 'settle', at: hexAt(e.hex), opts: { w: 28 } }];
		default:
			return [];
	}
}

/**
 * Tidewild on the board: dust where a ship is launched or sails to, a thud where the corsair drops
 * anchor, a puff as the mist lifts off a hex, and dust at a spot that gives up cloth, kin, a stage or
 * a wall. Landfall rises on its settler's panel.
 */
export function tideFx(e: TideEvent): FxCall[] {
	const side = (s: number, w = 22): FxCall => ({ id: 'settle', at: sideAt(s), opts: { w } });
	const hex = (h: number, w = 30): FxCall => ({ id: 'settle', at: hexAt(h), opts: { w } });
	switch (e.type) {
		case 'ship':
			return [side(e.at)];
		case 'moved':
			return [side(e.to)];
		case 'corsair':
			return [{ id: 'thud', at: hexAt(e.hex) }];
		case 'revealed':
			return [{ id: 'poof', at: hexAt(e.hex) }];
		case 'landfall':
			return [dust(e.at), { id: 'beam', at: seatAt(e.seat), seat: e.seat }];
		case 'cloth':
		case 'rescued':
		case 'raided':
			return [hex(e.hex)];
		default:
			return [];
	}
}
