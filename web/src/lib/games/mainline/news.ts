/** What a Mainline player may keep until dismissed (`prefs.keepNews`): what the others built. Pure. */
import { seatVar } from '#lib/design/table/seats.js';
import type { PublicView } from '#lib/engine/mainline.js';
import type { NewsItem } from '../news.js';
import { city, routeName } from './data.js';
import { eventsSince } from './story.js';

export function newsBetween(
	was: PublicView | null,
	now: PublicView,
	c: { me: number; who: (seat: number) => string }
): NewsItem[] {
	return eventsSince(was, now).flatMap((e): NewsItem[] => {
		if (e.type === 'lastRound')
			return [{ title: 'Last round', note: 'Everyone gets one more turn.', lines: [] }];
		if ((e.type !== 'claimed' && e.type !== 'built') || e.seat === c.me) return [];
		const what = e.type === 'claimed' ? routeName(e.route) : `A station in ${city(e.city)}`;
		const n = e.type === 'claimed' ? e.points : 1;
		const label = e.type === 'claimed' ? (n === 1 ? 'point' : 'points') : 'station';
		return [
			{
				title: what,
				lines: [
					{
						seat: e.seat,
						who: c.who(e.seat),
						parts: [{ n, color: seatVar(e.seat), label, text: `${n} ${label}` }]
					}
				]
			}
		];
	});
}
