/** What a Hedgerow player may keep until dismissed (`prefs.keepNews`): the others' birds. Pure. */
import { seatVar } from '#lib/design/table/seats.js';
import type { PublicView } from '#lib/engine/hedgerow.js';
import type { NewsItem } from '../news.js';
import { bird } from './data.js';
import { eventsSince } from './story.js';

export function newsBetween(
	was: PublicView | null,
	now: PublicView,
	c: { me: number; who: (seat: number) => string }
): NewsItem[] {
	return eventsSince(was, now).flatMap((e): NewsItem[] => {
		if (e.type === 'round' && e.round > 1)
			return [
				{ title: `Round ${e.round}`, note: `${c.who(e.start)} to start.`, lines: [] }
			];
		if (e.type !== 'played' || e.seat === c.me) return [];
		const { name, points } = bird(e.bird);
		const label = points === 1 ? 'point' : 'points';
		return [
			{
				title: name,
				lines: [
					{
						seat: e.seat,
						who: c.who(e.seat),
						parts: [{ n: points, color: seatVar(e.seat), label, text: `${points} ${label}` }]
					}
				]
			}
		];
	});
}
