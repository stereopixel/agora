/** The piece of the map a ticket shows: both its cities with room round them, in the picture's shape. Pure. */
import { LAYOUT, RULES } from './data.js';
import { MAP_AT } from './paint.js';

export interface Crop {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** `aspect`: width for each unit of height. Never runs off the painting. */
export function cropOf(ticket: number, aspect: number): Crop {
	const { a, b } = RULES.tickets[ticket];
	const [p, q] = [LAYOUT.cities[a], LAYOUT.cities[b]];
	const room = 0.3 * Math.hypot(p.x - q.x, p.y - q.y) + 60;
	let w = Math.abs(p.x - q.x) + room;
	let h = Math.abs(p.y - q.y) + room;
	if (w / h < aspect) w = h * aspect;
	else h = w / aspect;
	const fit = Math.min(1, MAP_AT.w / w, MAP_AT.h / h);
	w *= fit;
	h *= fit;
	const within = (at: number, size: number, from: number, all: number) =>
		Math.max(from, Math.min(from + all - size, at - size / 2));
	return {
		x: within((p.x + q.x) / 2, w, MAP_AT.x, MAP_AT.w),
		y: within((p.y + q.y) / 2, h, MAP_AT.y, MAP_AT.h),
		w,
		h
	};
}
