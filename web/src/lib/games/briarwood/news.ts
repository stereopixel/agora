/**
 * What a Briarwood player may keep until dismissed (`prefs.keepNews`): the points and cards that
 * changed hands among the newest events, as the beats read them (`beats.ts`). Pure.
 */
import type { Event } from '#lib/engine/briarwood.js';
import type { NewsItem } from '../news.js';
import { happened, type Part } from './beats.js';

export interface NewsCtx {
	who: (seat: number) => string;
	text: (e: Event) => string;
}

const WORD: Record<Part['kind'], [string, string]> = {
	point: ['point', 'points'],
	card: ['card', 'cards'],
	supporter: ['supporter', 'supporters']
};

/** The last `fresh` of `events` as one entry, or nothing if no one's holdings changed. */
export function newsOf(events: Event[], fresh: number, c: NewsCtx): NewsItem | null {
	if (fresh <= 0) return null;
	const { gains } = happened(events, fresh, -1);
	if (!gains.size) return null;
	const newest = events.slice(Math.max(0, events.length - fresh));
	// the first event that moved something names the entry
	const cause = newest.find((_, i) => happened(newest.slice(0, i + 1), 1, -1).gains.size > 0);
	return {
		title: cause ? c.text(cause) : 'Holdings changed',
		lines: [...gains].map(([seat, parts]) => ({
			seat,
			who: c.who(seat),
			parts: parts.map((p) => {
				const label = WORD[p.kind][Math.abs(p.n) === 1 ? 0 : 1];
				return {
					n: p.n,
					color: p.kind === 'point' ? `var(--seat-${seat % 8})` : 'var(--bw-card)',
					card: p.kind !== 'point',
					text: `${Math.abs(p.n)} ${label}`,
					label
				};
			})
		}))
	};
}
