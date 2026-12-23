/**
 * What happened as entries to keep until read (`games/news.ts`): production, cards changing hands,
 * the fleet's landing and a city lost. It reads who gave and got what from the same place as the
 * story (`flow.ts`), so hidden cards stay hidden, and its words are the log's own. Pure.
 */
import { GOODS, type Event, type PublicView } from '#lib/engine/emberholm.js';
import type { NewsItem, NewsLine, NewsPart } from '../news.js';
import { transfersOf, type Part, type Transfer } from './flow.js';
import { landingOf } from './landing.js';

export interface NewsCtx {
	me: number;
	who: (seat: number) => string;
	look: (part: Part) => Omit<NewsPart, 'n'>;
	/** The log's line for an event. */
	text: (e: Event) => string | null;
}

/** What each player gained and lost, in the order they first come up. */
function lines(transfers: Transfer[], c: NewsCtx): NewsLine[] {
	const seats = new Map<number, Part[]>();
	const add = (seat: number | null, p: Part, sign: number) => {
		if (seat === null) return;
		const parts = seats.get(seat) ?? [];
		const same = parts.find((q) =>
			'good' in p ? 'good' in q && q.good === p.good : 'card' in q && q.card === p.card
		);
		if (same) same.n += p.n * sign;
		else parts.push({ ...p, n: p.n * sign });
		seats.set(seat, parts);
	};
	for (const t of transfers)
		for (const p of t.parts) {
			add(t.from, p, -1);
			add(t.to, p, 1);
		}
	return [...seats].map(([seat, parts]) => ({
		seat,
		who: c.who(seat),
		parts: parts.filter((p) => p.n).map((p) => ({ n: p.n, ...c.look(p) }))
	}));
}

/** The entries `events` leave, oldest first; `was` and `now` are the table either side of them. */
export function newsOf(events: Event[], was: PublicView, now: PublicView, c: NewsCtx): NewsItem[] {
	const out: NewsItem[] = [];
	const hands = {
		before: was.players.map((p) => p.cards),
		after: now.players.map((p) => p.cards),
		named: null
	};
	let rolled: string | null = null;
	for (let i = 0; i < events.length; i++) {
		const e = events[i];
		if (e.type === 'rolled') {
			rolled = `${c.who(e.seat)} rolled ${e.dice[0] + e.dice[1]}`;
			continue;
		}
		if (e.type === 'shortage') {
			const last = out.at(-1);
			const good = GOODS[e.resource];
			if (last)
				last.note = last.note
					? last.note.replace(/\.$/, ` and ${good}.`)
					: `The bank is out of ${good}.`;
			continue;
		}
		if (e.type === 'ash' && e.event.type === 'attack') {
			const l = landingOf(e.event, was);
			const names = (seats: number[]) => seats.map(c.who).join(', ');
			const note = l.losers.length
				? `Losing a city: ${names(l.losers)}.`
				: l.outcome === 'draw'
					? `Strongest, tied: ${names(l.winners)}. Each draws a card.`
					: null;
			out.push({ title: c.text(e) ?? 'The fleet lands', ...(note && { note }), lines: [] });
			continue;
		}
		if (e.type === 'ash' && e.event.type === 'pillaged') {
			out.push({ title: c.text(e) ?? 'A city is lost', lines: [] });
			continue;
		}
		const same = [e];
		if (e.type === 'discarded')
			for (let n = events[i + 1]; n?.type === 'discarded'; n = events[++i + 1]) same.push(n);
		const moved = same.flatMap((x) => transfersOf(x, hands));
		if (!moved.length) {
			// nobody was paid, but the bank may have run short: the note needs somewhere to go
			if (e.type === 'produced' && events[i + 1]?.type === 'shortage')
				out.push({ title: rolled ?? 'Resources handed out', lines: [] });
			continue;
		}
		const title =
			e.type === 'produced'
				? (rolled ?? 'Resources handed out')
				: same.length > 1
					? 'Cards discarded for the 7'
					: (c.text(e) ?? 'Cards changed hands');
		out.push({ title, lines: lines(moved, c) });
	}
	return out;
}
