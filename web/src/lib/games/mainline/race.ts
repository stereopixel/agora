/** The two races everyone watches: who runs out of trains first, and who has the longest line. Pure. */
import type { PublicView } from '#lib/engine/mainline.js';
import { RULES } from './data.js';

/** The last round starts once someone ends a turn with this many trains or fewer (RULES.md L10). */
export const LAST_AT = 2;

export interface EndRace {
	/** Trains the closest player still has to lay before the last round. */
	away: number;
	/** Who is closest. */
	seats: number[];
	/** Turns left once the last round is on. */
	turns: number | null;
	/** How far the game has come, 0 to 1. */
	done: number;
}
export function endRace(pub: PublicView): EndRace {
	const trains = pub.players.map((p) => p.trains);
	const least = Math.min(...trains);
	const away = Math.max(0, least - LAST_AT);
	return {
		away,
		seats: trains.flatMap((t, s) => (t === least ? [s] : [])),
		turns: pub.last,
		done: pub.last !== null ? 1 : 1 - away / (RULES.trains - LAST_AT)
	};
}

/** Every seat by its longest line, longest first; `leads` marks who would score it now. */
export function lines(pub: PublicView): { seat: number; length: number; leads: boolean }[] {
	const best = Math.max(...pub.players.map((p) => p.longest));
	return pub.players
		.map((p, seat) => ({ seat, length: p.longest, leads: best > 0 && p.longest === best }))
		.sort((a, b) => b.length - a.length || a.seat - b.seat);
}
