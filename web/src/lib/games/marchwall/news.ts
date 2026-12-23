/**
 * The words for what happened, read from the public events: the log, and the updates players may
 * keep until they dismiss them (`prefs.keepNews`). Pure.
 */
import { seatVar } from '#lib/design/table/seats.js';
import type { Event } from '#lib/engine/marchwall.js';
import type { NewsItem } from '../news.js';
import { capital, KIND_NAME, names, plural } from './features.js';
import { pieceName } from './geometry.js';

type Who = (seat: number) => string;
type Scored = Extract<Event, { kind: 'scored' }>;

/** One scoring in words. */
export function scoreLine(e: Scored, who: Who): string {
	const n = new Set(e.members.map((m) => m.tile)).size;
	const what =
		e.feature === 'priory' ? 'a priory' : `a ${KIND_NAME[e.feature]} of ${plural(n, 'tile')}`;
	if (!e.seats.length)
		return e.last
			? `${capital(what)} paid no one.`
			: `${capital(what)} finished with no one on it.`;
	return `${capital(names(e.seats, who))} scored ${e.points}${e.seats.length > 1 ? ' each' : ''} for ${what}.`;
}

/** The log's events: each turn headed by who played it, the final count under its own. */
export type LogEntry = { type: 'turn'; seat: number } | { type: 'did'; event: Event };

export function logEntries(events: readonly Event[]): LogEntry[] {
	const out: LogEntry[] = [];
	let open: number | null = null;
	for (const event of events) {
		if ((event.kind === 'placed' || event.kind === 'discarded') && open !== event.seat) {
			open = event.seat;
			out.push({ type: 'turn', seat: event.seat });
		}
		out.push({ type: 'did', event });
	}
	return out;
}

/** One log line under its turn's heading. */
export function logLine(e: Event, who: Who): string {
	switch (e.kind) {
		case 'placed':
			return 'Laid a tile.';
		case 'discarded':
			return 'Drew a tile that fits nowhere; it went back in the box.';
		case 'deployed':
			return `Sent a ${pieceName(e.piece)}.`;
		case 'scored':
			return scoreLine(e, who);
		case 'finished':
			return 'The tiles ran out: the game is over.';
	}
}

/** What a seat may keep: a scoring that paid someone. */
export function newsItem(e: Event, who: Who): NewsItem | null {
	if (e.kind !== 'scored' || !e.seats.length) return null;
	const text = plural(e.points, 'point');
	return {
		title: `${capital(KIND_NAME[e.feature])} scored`,
		lines: e.seats.map((seat) => ({
			seat,
			who: who(seat),
			parts: [{ n: e.points, color: seatVar(seat), text, label: text }]
		}))
	};
}
