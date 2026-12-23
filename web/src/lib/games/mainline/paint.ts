/**
 * Mainline's painted art set (`/art/mainline/<set>/`, built by `just art-mainline`): the map, the
 * nine train cards, the backs of the cards and tickets, and every seat's train and station.
 */
import type { Card } from '#lib/engine/mainline.js';
import { artRoot, artVersion } from '#lib/skins/art.js';

/** The map picture in board units: it runs past the board (`LAYOUT`) on every side. */
export const MAP_AT = { x: -135, y: -178, w: 1600, h: 1200 };

const url = (file: string, root = artRoot('mainline')) => `${root}/${file}${artVersion(root)}`;

export const paint = {
	map: (root?: string) => url('map.webp', root),
	card: (c: Card, root?: string) => url(`card-${c ?? 'locomotive'}.webp`, root),
	cardBack: (root?: string) => url('card-back.webp', root),
	ticketBack: (root?: string) => url('ticket-back.webp', root),
	/** The same, small beside a number. */
	mini: (of: 'card' | 'ticket', root?: string) => url(`${of}-back-mini.webp`, root),
	train: (seat: number, root?: string) => url(`train.seat-${seat % 8}.webp`, root),
	station: (seat: number, root?: string) => url(`station.seat-${seat % 8}.webp`, root)
};
