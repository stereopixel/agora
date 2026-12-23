/**
 * What a Colossi player may keep until dismissed (`prefs.keepNews`): what everyone else did with
 * their card, and how an age's conflicts ended. Pure.
 */
import type { PublicView } from '#lib/engine/colossi.js';
import type { NewsItem, NewsPart } from '../news.js';
import { AGES, building } from './data.js';
import { eventsSince, playText, type Teller } from './story.js';

export function newsBetween(was: PublicView | null, now: PublicView, t: Teller): NewsItem[] {
	return eventsSince(was, now).flatMap((e): NewsItem[] => {
		if (e.type === 'picks')
			return [
				{
					title: `${AGES[e.age - 1]}, card ${e.pick}`,
					lines: e.plays
						.filter((p) => p.seat !== t.me)
						.map((p) => {
							const label = playText(p, t);
							const part: NewsPart =
								p.deed.type === 'built'
									? {
											n: 1,
											color: `var(--co-${building(p.deed.building).family})`,
											text: building(p.deed.building).name,
											label
										}
									: p.deed.type === 'raised'
										? { n: 1, color: 'var(--co-stage)', text: `stage ${p.deed.stage + 1}`, label }
										: { n: -1, color: 'var(--co-coin)', text: 'card sold', label };
							return { seat: p.seat, who: t.who(p.seat), parts: [{ ...part, card: true }] };
						})
				}
			];
		if (e.type !== 'war') return [];
		return [
			{
				title: `${AGES[e.age - 1]}: conflicts`,
				lines: now.cities.flatMap((c, seat) => {
					const n = c.conflicts.filter((x) => x.age === e.age).reduce((m, x) => m + x.points, 0);
					return n
						? [
								{
									seat,
									who: t.who(seat),
									parts: [{ n, color: 'var(--co-victory)', label: 'points from conflicts' }]
								}
							]
						: [];
				})
			}
		];
	});
}
