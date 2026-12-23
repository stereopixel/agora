/** What a player may keep until dismissed (`prefs.keepNews`): Prestige won and lost. Pure. */
import { seatVar } from '#lib/design/table/seats.js';
import type { PublicView } from '#lib/engine/driftwake.js';
import type { NewsItem, NewsLine } from '../news.js';

type View = Pick<PublicView, 'players' | 'turn'>;

export function newsBetween(
	was: View | null,
	now: View,
	who: (seat: number) => string
): NewsItem | null {
	if (!was || now.turn < was.turn) return null;
	const lines: NewsLine[] = now.players.flatMap((p, seat) => {
		const n = p.prestige - (was.players[seat]?.prestige ?? p.prestige);
		if (!n) return [];
		const text = `${n > 0 ? '+' : '−'}${Math.abs(n)} Prestige`;
		return [
			{ seat, who: who(seat), parts: [{ n, color: seatVar(seat), text, label: 'Prestige' }] }
		];
	});
	return lines.length ? { title: 'Prestige changed', lines } : null;
}
