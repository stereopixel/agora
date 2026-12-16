/**
 * How what just happened looks in Emberholm: a part of a beat (a good, a card) as a glyph in its
 * colour, and the flights that carry it between the board, the bank and the players' mats.
 */
import { GOODS, MAPS, mapOf, type PublicView } from '#lib/engine/emberholm.js';
import { TRACK_NAMES } from '#lib/engine/ashfleet.js';
import { centre, type FlightView } from '#lib/design/table/Flights.svelte';
import { landingFor, seatPoint } from '#lib/design/table/flights.js';
import type { DeltaPart } from '#lib/design/table/Delta.svelte';
import { GOOD_VARS, RESOURCE_ICONS, TRACK_ICONS } from './art.js';
import { TIMING, type Flight, type Part } from './events.svelte.js';
import { paint } from './paint.js';

/** A Shield's glyph (Icon's), for its flight and pulse. */
const SHIELD = 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z';

export type PartLook = Omit<DeltaPart, 'n' | 'label'> & { label: string };

/** How a part of a beat looks: a good's glyph in its colour, or a card. */
export function partLook(p: Part): PartLook {
	const many = Math.abs(p.n) !== 1;
	if ('good' in p)
		return {
			color: `var(${GOOD_VARS[p.good]})`,
			icon: RESOURCE_ICONS[p.good],
			label: `${Math.abs(p.n)} ${GOODS[p.good]}`
		};
	if (p.card === 'shield')
		return {
			color: 'var(--accent)',
			icon: SHIELD,
			card: true,
			label: `${Math.abs(p.n)} Shield${many ? 's' : ''}`
		};
	if (p.card === 'dev' || p.card === 'hidden')
		return {
			color: 'var(--back-a)',
			card: true,
			label: `${Math.abs(p.n)} ${p.card === 'dev' ? 'development ' : ''}card${many ? 's' : ''}`
		};
	return {
		color: `var(--ash-${p.card})`,
		icon: TRACK_ICONS[p.card],
		card: true,
		label: `a ${TRACK_NAMES[p.card]} card`
	};
}

/** Where a hex is on screen (the board's middle for the bank), read when a flight starts. */
function boardPoint(pub: PublicView, hex: number | null): { x: number; y: number } | null {
	const svg = document.querySelector<SVGSVGElement>('[data-board] svg[role="group"]');
	if (!svg) return null;
	if (hex === null) return centre(svg);
	const h = (MAPS[mapOf(pub)] ?? MAPS.standard).hexes[hex];
	const m = svg.getScreenCTM();
	if (!h || !m) return null;
	const pt = new DOMPoint(h.x, h.y).matrixTransform(m);
	return { x: pt.x, y: pt.y };
}

/** The flights now in the air, with where each starts and lands (yours land on what changed). */
export function flightViews(
	flights: Flight[],
	pub: PublicView | null,
	me: number,
	root: string
): FlightView[] {
	return flights.map((f) => {
		const look = partLook(f.part);
		return {
			id: f.id,
			delay: f.delay,
			color: look.color,
			icon: look.icon,
			// goods and a development card fly as their painted pictures
			img:
				'good' in f.part
					? paint.res(root, f.part.good)
					: 'card' in f.part && (f.part.card === 'dev' || f.part.card === 'hidden')
						? paint.card(root, 'back')
						: undefined,
			card: look.card,
			duration: TIMING.flight,
			from: () =>
				!pub
					? null
					: f.from === 'bank'
						? boardPoint(pub, null)
						: 'hex' in f.from
							? boardPoint(pub, f.from.hex)
							: seatPoint(f.from.seat),
			// yours land on what changed: the good's tile, the new development card, your city
			to: () =>
				f.to !== me
					? seatPoint(f.to)
					: 'good' in f.part
						? landingFor(f.to, `[data-good="${f.part.good}"]`)
						: f.part.card === 'dev'
							? landingFor(f.to, '[data-dev-hand] li:last-child')
							: f.part.card !== 'hidden'
								? landingFor(f.to, '.player-mat .wrap .city', '.player-mat-side .wrap .city')
								: seatPoint(f.to)
		};
	});
}
