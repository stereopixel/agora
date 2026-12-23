/** What changed in each player's holdings over the newest events: points, cards, supporters. Pure. */
import type { Event } from '#lib/engine/briarwood.js';

export interface Part {
	kind: 'point' | 'card' | 'supporter';
	n: number;
}

/** Per seat, summed by kind over the last `fresh` of `events`; seats with nothing are left out. */
export function gainsOf(events: Event[], fresh: number): Map<number, Part[]> {
	const sums = new Map<number, Map<Part['kind'], number>>();
	const gain = (seat: number, kind: Part['kind'], n: number) => {
		const m = sums.get(seat) ?? new Map<Part['kind'], number>();
		m.set(kind, (m.get(kind) ?? 0) + n);
		sums.set(seat, m);
	};
	for (const e of events.slice(Math.max(0, events.length - fresh))) {
		if (e.type === 'scored') gain(e.seat, 'point', e.points);
		else if (e.type === 'drew') gain(e.seat, 'card', e.count);
		else if (e.type === 'took') gain(e.seat, 'card', 1);
		else if (e.type === 'supporter') gain(e.seat, 'supporter', 1);
		else if (e.type === 'discarded' || e.type === 'edict') gain(e.seat, 'card', -e.faces.length);
		else if (e.type === 'robbed') {
			gain(e.victim, 'card', -1);
			gain(e.thief, 'card', 1);
		} else if (e.type === 'aided') {
			gain(e.seat, 'card', -1);
			gain(e.target, 'card', 1);
		}
	}
	const out = new Map<number, Part[]>();
	for (const [seat, m] of sums) {
		const parts = [...m].filter(([, n]) => n !== 0).map(([kind, n]) => ({ kind, n }));
		if (parts.length) out.set(seat, parts);
	}
	return out;
}
