/**
 * Taproom's sounds outside a story: a die taken from a coaster, a die set down. The rest are the
 * story's own cues (`story.ts`), so a sound and what it is about come together. Pure.
 */
import { voiceOf, type Cue } from '#lib/audio/cue.js';
import type { PublicView } from '#lib/engine/taproom.js';

export const PACK = 'taproom';

export function smallCues(was: PublicView | null, now: PublicView, me: number): Cue[] {
	if (!was || was.turn !== now.turn) return [];
	const seats = now.players.length;
	if (was.phase === 'draft' && now.phase !== 'serve') {
		const took = now.players.flatMap((p, s) =>
			p.dice.length > was.players[s].dice.length ? [s] : []
		);
		return took.map((s) => ({ id: 'taproom.pick', ...voiceOf(s, me, seats) }));
	}
	if (was.phase === 'plan' && now.phase === 'plan') {
		const placed = (v: PublicView) => v.players[me]?.dice.filter((d) => d.at).length ?? 0;
		const d = placed(now) - placed(was);
		if (d) return [{ id: 'taproom.place', rate: d > 0 ? 1 : 0.85 }];
	}
	return [];
}
