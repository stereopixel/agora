/**
 * What a Hearts player may keep until dismissed (`prefs.keepNews`): points taken in a trick and
 * how each hand scored. Read from how the view changed. Pure.
 */
import type { PublicView } from '#lib/engine/hearts.js';
import type { NewsItem, NewsLine } from '../news.js';

type View = Pick<PublicView, 'handPoints' | 'history'>;

export interface NewsCtx {
	who: (seat: number) => string;
}

function lines(points: readonly number[], c: NewsCtx): NewsLine[] {
	return points.flatMap((n, seat) => {
		if (n <= 0) return [];
		const label = n === 1 ? 'point' : 'points';
		const part = { n, color: `var(--seat-${seat})`, text: `${n} ${label}`, label };
		return [{ seat, who: c.who(seat), parts: [part] }];
	});
}

export function newsBetween(was: View | null, pub: View, c: NewsCtx): NewsItem | null {
	if (!was) return null;
	if (pub.history.length > was.history.length) {
		const hand = pub.history.length;
		const h = pub.history[hand - 1];
		return {
			title:
				h.moon !== null ? `${c.who(h.moon)} shot the moon in hand ${hand}` : `Hand ${hand} scored`,
			lines: lines(h.points, c)
		};
	}
	const took = lines(
		pub.handPoints.map((n, s) => n - (was.handPoints[s] ?? 0)),
		c
	);
	if (!took.length) return null;
	return { title: `${took.map((l) => l.who).join(', ')} took points`, lines: took };
}
