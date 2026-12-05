/**
 * What a Driftwake player may keep until dismissed (`prefs.keepNews`): the Prestige and Credits that
 * changed hands in the new events, as the beats read them (`beats.ts`). Pure.
 */
import type { Event } from '#lib/engine/driftwake.js';
import type { NewsItem } from '../news.js';
import { happened } from './beats.js';

export interface NewsCtx {
	who: (seat: number) => string;
	/** An event's log line, or null for the ones that say nothing. */
	text: (e: Event) => string | null;
}

const LOOK: Record<'prestige' | 'credits', { label: string; color: string }> = {
	prestige: { label: 'Prestige', color: 'var(--dw-prestige)' },
	credits: { label: 'Credits', color: 'var(--ink-soft)' }
};

/** The new events as one entry, or nothing if no one was paid or lost anything. */
export function newsOf(fresh: Event[], c: NewsCtx): NewsItem | null {
	const { gains } = happened(fresh);
	if (!gains.size) return null;
	// the floor passing and cards drawn are no headline for pay
	const title = fresh
		.filter((e) => e.type !== 'floor' && e.type !== 'drew')
		.map(c.text)
		.find((t) => t !== null);
	return {
		title: title ?? 'Pay and losses',
		lines: [...gains].map(([seat, parts]) => ({
			seat,
			who: c.who(seat),
			parts: parts.flatMap((p) =>
				p.what === 'card'
					? []
					: [
							{
								n: p.n,
								color: LOOK[p.what].color,
								text: `${Math.abs(p.n)} ${LOOK[p.what].label}`,
								label: LOOK[p.what].label
							}
						]
			)
		}))
	};
}
