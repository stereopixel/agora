/**
 * The updates a Dustreach
 * player may keep until dismissed (`prefs.keepNews`). The view's events are only the Sleepers'
 * latest, so what changed hands is read from how the view changed. Pure.
 */
import type { DeltaPart } from '#lib/design/table/Delta.svelte';
import type { Event, Player, PublicView } from '#lib/engine/dustreach.js';
import type { NewsItem, NewsLine } from '../news.js';

type Holdings = Pick<Player, 'stock' | 'units' | 'cards' | 'claimed'>;
type View = Pick<PublicView, 'seq' | 'turn' | 'scores' | 'events'> & { players: Holdings[] };

export interface NewsCtx {
	me: number;
	who: (seat: number) => string;
	text: (e: Event) => string;
}

const GOODS = ['coal', 'iron', 'gold', 'phosphate'];
/** Sleeper doings that are news in themselves (moves and flips show on the board). */
const TOLD = new Set<Event['type']>(['claimed', 'blighted', 'portLost']);
const total = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

function part(n: number, color: string, one: string, many = one): DeltaPart {
	const label = Math.abs(n) === 1 ? one : many;
	return { n, color, text: `${Math.abs(n)} ${label}`, label };
}

function lineFor(was: View, pub: View, seat: number, c: NewsCtx): NewsLine | null {
	const a = was.players[seat];
	const b = pub.players[seat];
	const parts: DeltaPart[] = GOODS.flatMap((good, g) => {
		const n = b.stock[g] - a.stock[g];
		return n ? [part(n, `var(--dr-${good})`, good)] : [];
	});
	const units = total(b.units) - total(a.units);
	if (units) parts.push(part(units, `var(--seat-${seat})`, 'unit', 'units'));
	const cards = b.cards.length - a.cards.length;
	if (cards) parts.push(part(cards, 'var(--back-a)', 'help card', 'help cards'));
	const points = pub.scores[seat] - was.scores[seat];
	if (points) parts.push(part(points, `var(--seat-${seat})`, 'point', 'points'));
	return parts.length ? { seat, who: c.who(seat), parts } : null;
}

/** The updates between two views; none for the first view. */
export function newsBetween(was: View | null, pub: View, c: NewsCtx): NewsItem[] {
	if (!was || pub.seq === was.seq) return [];
	const lines = pub.players.flatMap((_, seat) => {
		// what you just did yourself is no news to you
		if (seat === c.me && was.turn === c.me) return [];
		return lineFor(was, pub, seat, c) ?? [];
	});
	const told = pub.events.filter((e) => TOLD.has(e.type)).map(c.text);
	if (!lines.length && !told.length) return [];
	return [
		{
			title: told[0] ?? 'Stores and forces changed',
			...(told.length > 1 ? { note: `${told.slice(1).join('. ')}.` } : {}),
			lines
		}
	];
}
