/**
 * Everyone's money at the end of each year, for the results' chart. The view keeps what each year
 * paid (`history`) and every deal (`deals`, with its year); worked back from the money at the end,
 * so the first point is the money everyone started with, whatever it was. Money is secret during
 * play (R9.1); this is for when the game is over and the totals are shown anyway.
 */
import { marksShort, type PublicView } from '#lib/engine/quayside.js';

/** `[seat][point]`: point 0 is the start, point y the end of year y (1-based). */
export function moneyByYear(pub: Pick<PublicView, 'money' | 'history' | 'deals'>): number[][] {
	const years = pub.history.length;
	return pub.money.map((final, seat) => {
		// what came in during year y (0-based): its income and its deals' money
		const gain = (y: number) => {
			let n = pub.history[y]?.[seat] ?? 0;
			for (const d of pub.deals) {
				if (d.year !== y) continue;
				const o = d.offer;
				if (o.from === seat) n += o.take.money - o.give.money;
				else if (o.to === seat) n += o.give.money - o.take.money;
			}
			return n;
		};
		const points = [final];
		for (let y = years - 1; y >= 0; y--) points.unshift(points[0] - gain(y));
		return points;
	});
}

/** The results' rows: what each year paid everyone. */
export const yearRows = (pub: Pick<PublicView, 'history'>) =>
	pub.history.map((paid, y) => ({ label: String(y + 1), points: paid }));

/** The results' chart: money each year, with income each year as its second view. */
export function moneyTrend(pub: Pick<PublicView, 'money' | 'history' | 'deals'>) {
	return {
		title: 'Money each year',
		short: 'Money',
		labels: ['Start', ...pub.history.map((_, y) => String(y + 1))],
		values: moneyByYear(pub),
		// the axis: 1M, not 1000k
		format: (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : marksShort(n)),
		more: [
			{
				title: 'Income each year',
				short: 'Income',
				labels: pub.history.map((_, y) => String(y + 1)),
				values: pub.money.map((_, seat) => pub.history.map((paid) => paid[seat] ?? 0))
			}
		]
	};
}
