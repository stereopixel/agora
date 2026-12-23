/**
 * What a Taproom player may keep until dismissed (`prefs.keepNews`): tiles improved, read from how the view changed. Pure.
 */
import { seatVar } from '#lib/design/table/seats.js';
import type { PublicView } from '#lib/engine/taproom.js';
import type { NewsItem, NewsLine } from '../news.js';

type View = Pick<PublicView, 'players' | 'turn'>;

export interface NewsCtx {
	who: (seat: number) => string;
}

const improved = (p: View['players'][number]) => p.upgraded.filter(Boolean).length;

export function newsBetween(was: View | null, pub: View, c: NewsCtx): NewsItem | null {
	if (!was || pub.turn < was.turn) return null;
	const lines: NewsLine[] = pub.players.flatMap((p, seat) => {
		const before = was.players[seat];
		if (!before) return [];
		const n = improved(p) - improved(before);
		if (n <= 0) return [];
		const label = n === 1 ? 'tile improved' : 'tiles improved';
		return [
			{
				seat,
				who: c.who(seat),
				parts: [{ n, color: seatVar(seat), text: `${n} ${label}`, label }]
			}
		];
	});
	if (!lines.length) return null;
	return { title: `${lines.map((l) => l.who).join(', ')} improved a tile`, lines };
}
