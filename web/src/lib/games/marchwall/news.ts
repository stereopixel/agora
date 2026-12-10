/**
 * The words for what happened, read from the public events: the log, and the updates players may
 * keep until they dismiss them (`prefs.keepNews`). Pure.
 */
import { LAYOUTS, type Event } from '#lib/engine/marchwall.js';
import type { NewsItem } from '../news.js';
import { pieceName } from './geometry.js';
import { KIND_NAME } from './table.logic.js';

export interface NewsCtx {
	who: (seat: number) => string;
}

type Scored = Extract<Event, { kind: 'scored' }>;

const tilesOf = (e: Scored) => new Set(e.members.map((m) => m.tile)).size;
const names = (seats: number[], c: NewsCtx) => seats.map(c.who).join(' and ');

/** One scoring in words. */
export function scoreLine(e: Scored, c: NewsCtx): string {
	const n = tilesOf(e);
	const what =
		e.feature === 'priory'
			? 'a priory'
			: `a ${KIND_NAME[e.feature]} of ${n} tile${n === 1 ? '' : 's'}`;
	const when = e.last ? 'At the end, ' : '';
	if (!e.seats.length) {
		return e.last ? `At the end, ${what} scored for no one.` : `${what} closed with no one on it.`;
	}
	const each = e.seats.length > 1 ? ' each' : '';
	return `${when}${names(e.seats, c)} scored ${e.points}${each} for ${what}.`;
}

/** One log line for an event; null for those with nothing to say. */
export function logLine(e: Event, c: NewsCtx): string | null {
	switch (e.kind) {
		case 'placed':
			return `${c.who(e.seat)} laid a tile.`;
		case 'discarded':
			return `${c.who(e.seat)} drew a tile that fits nowhere (${LAYOUTS[e.tile].id.replaceAll('-', ' ')}); it went back in the box.`;
		case 'deployed':
			return `${c.who(e.seat)} sent a ${pieceName(e.piece)} out.`;
		case 'scored':
			return scoreLine(e, c);
		case 'finished':
			return 'The tiles are used up: the game is over.';
	}
}

/** What a seat may keep: a scoring that paid someone. */
export function newsItem(e: Event, c: NewsCtx): NewsItem | null {
	if (e.kind !== 'scored' || !e.seats.length) return null;
	const text = `${e.points} ${e.points === 1 ? 'point' : 'points'}`;
	return {
		title: `${e.feature[0].toUpperCase()}${e.feature.slice(1)} scored`,
		lines: e.seats.map((seat) => ({
			seat,
			who: c.who(seat),
			parts: [{ n: e.points, color: `var(--seat-${seat})`, text, label: text }]
		}))
	};
}

/** The last thing `seat` did, in a few words for its panel ("Scored 4 for a town"); null before. */
export function lastDone(events: readonly Event[], seat: number): string | null {
	for (let i = events.length - 1; i >= 0; i--) {
		const e = events[i];
		if (e.kind === 'scored' && e.seats.includes(seat)) {
			const what = e.feature === 'priory' ? 'a priory' : `a ${KIND_NAME[e.feature]}`;
			return `Scored ${e.points} for ${what}`;
		}
		if (!('seat' in e) || e.seat !== seat) continue;
		if (e.kind === 'deployed') return `Sent a ${pieceName(e.piece)} out`;
		if (e.kind === 'placed') return 'Laid a tile';
		if (e.kind === 'discarded') return 'Drew a tile that fits nowhere';
	}
	return null;
}
