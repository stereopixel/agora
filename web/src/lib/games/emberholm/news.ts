/**
 * Emberholm's beats as entries to keep until read (`games/news.ts`): production, cards changing
 * hands, the fleet's landing and a city lost. Hidden cards stay as hidden as the beat shows them,
 * and words about events are the log's own. Pure.
 */
import type { DeltaPart } from '#lib/design/table/Delta.svelte';
import { GOODS, type Event } from '#lib/engine/emberholm.js';
import type { NewsItem, NewsLine } from '../news.js';
import type { Beat, Move, Part } from './events.svelte.js';

export interface NewsCtx {
	me: number;
	who: (seat: number) => string;
	look: (part: Part) => Omit<DeltaPart, 'n'>;
	/** The log's line for an event. */
	text: (e: Event) => string | null;
}

const lines = (moves: Move[], c: NewsCtx): NewsLine[] =>
	moves.map((m) => ({
		seat: m.seat,
		who: c.who(m.seat),
		parts: m.parts.filter((p) => p.n).map((p) => ({ n: p.n, ...c.look(p) }))
	}));

export function newsOf(beat: Beat, c: NewsCtx): NewsItem | null {
	switch (beat.kind) {
		case 'roll':
			return null;
		case 'produce': {
			const r = beat.roll;
			return {
				title: r ? `${c.who(r.seat)} rolled ${r.total}` : 'Resources handed out',
				...(beat.short.length
					? { note: `The bank is out of ${beat.short.map((g) => GOODS[g]).join(' and ')}.` }
					: {}),
				lines: lines(beat.moves, c)
			};
		}
		case 'cards': {
			const sevens = beat.events.filter((e) => e.type === 'discarded').length > 1;
			const said = beat.events.flatMap((e) => c.text(e) ?? []).join(' ');
			return {
				title: sevens ? 'Cards discarded for the 7' : said || 'Cards changed hands',
				lines: lines(beat.moves, c)
			};
		}
		case 'landing': {
			const names = (seats: number[]) => seats.map(c.who).join(', ');
			const note = beat.losers.length
				? `Losing a city: ${names(beat.losers)}.`
				: beat.outcome === 'draw'
					? `Strongest, tied: ${names(beat.winners)}. Each draws a card.`
					: null;
			return {
				title: `The fleet lands: ${beat.fleet} against ${beat.island}. ${
					beat.held ? 'The island holds.' : 'The fleet wins.'
				}`,
				...(note ? { note } : {}),
				lines: []
			};
		}
		case 'pillage':
			return {
				title: `${c.who(beat.seat)} ${beat.seat === c.me ? 'lose' : 'loses'} a city to the fleet.`,
				lines: []
			};
	}
}
