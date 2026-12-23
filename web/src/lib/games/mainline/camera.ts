/** Fitting the map to the screen: whole on a computer, close enough to read and drag on a phone. Pure. */
import type { StageRoom } from '#lib/design/table/Stage.svelte';
import type { PanBounds, PanZoomState } from '#lib/design/table/pan-zoom.js';
import { fitView, type View } from '../fit.js';
import { LAYOUT, RULES } from './data.js';
import { MAP_AT } from './paint.js';

/** The playable map, with a little air round its outermost names. */
const CORNERS = [
	{ x: 0, y: 14, r: 0 },
	{ x: LAYOUT.width, y: LAYOUT.height - 4, r: 0 }
];
export const wholeMap = (room: StageRoom): View => fitView(CORNERS, room, room.keep);

/** A phone starts closer in: names readable, the rest a drag away. */
export const openingView = (base: View): PanZoomState => ({
	scale: Math.max(1, Math.min(3, base.w / 590)),
	tx: 0,
	ty: 0
});

export const BOUNDS: PanBounds = {
	x0: MAP_AT.x,
	y0: MAP_AT.y,
	x1: MAP_AT.x + MAP_AT.w,
	y1: MAP_AT.y + MAP_AT.h
};

/** The box round some routes and cities, with room to see what is near them. */
export function around(
	routes: readonly number[],
	cities: readonly number[],
	pad = 55
): PanBounds | null {
	const at = [
		...routes.flatMap((r) => [RULES.routes[r].a, RULES.routes[r].b].map((c) => LAYOUT.cities[c])),
		...cities.map((c) => LAYOUT.cities[c])
	];
	if (!at.length) return null;
	const xs = at.map((p) => p.x);
	const ys = at.map((p) => p.y);
	return {
		x0: Math.min(...xs) - pad,
		y0: Math.min(...ys) - pad,
		x1: Math.max(...xs) + pad,
		y1: Math.max(...ys) + pad
	};
}

/** What a phone's camera looks at: the story first, then what you are building or pointing at. */
export function focusOf(o: {
	step: readonly string[] | null;
	route: number | null;
	city: number | null;
	tickets: readonly number[];
	under: number;
}): { box: PanBounds; bottom: number } | null {
	const frame = (box: PanBounds | null, bottom: number) => (box ? { box, bottom } : null);
	const ids = (kind: string) =>
		(o.step ?? []).flatMap((s) => {
			const m = s.match(new RegExp(`data-${kind}="(\\d+)"`));
			return m ? [Number(m[1])] : [];
		});
	return (
		frame(around(ids('route'), ids('city')), 0) ??
		frame(around(o.route === null ? [] : [o.route], o.city === null ? [] : [o.city]), o.under) ??
		frame(
			around(
				[],
				o.tickets.flatMap((t) => [RULES.tickets[t].a, RULES.tickets[t].b])
			),
			o.under
		)
	);
}
