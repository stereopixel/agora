/**
 * What Taproom sounds like, from public information only, so every seat hears the same table.
 * Pure: diffs between two public views return cues weighted by `voiceOf`.
 */
import { outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { PublicView } from '#lib/engine/taproom.js';

export type Heard = Pick<PublicView, 'turn' | 'phase' | 'serving' | 'players' | 'outcome'>;

export function cuesFor(was: Heard | null, now: Heard, me: number): Cue[] {
	if (!was || now.turn < was.turn) return [];
	const seats = now.players.length;
	const out: Cue[] = [];

	if (!was.outcome && now.outcome) {
		const place = now.outcome.find((p) => p.seat === me);
		return [outcomeCue(place?.rank === 1)];
	}

	now.players.forEach((p, s) => {
		const prev = was.players[s];
		if (!prev) return;
		const v = voiceOf(s, me, seats);

		// Tile upgraded
		const flips = p.upgraded.filter(Boolean).length;
		const prevFlips = prev.upgraded.filter(Boolean).length;
		if (flips > prevFlips) out.push({ id: 'coin', ...v, rate: 1.18 });

		// Placed a die
		const placed = p.dice.filter((d) => d.at !== null).length;
		const prevPlaced = prev.dice.filter((d) => d.at !== null).length;
		if (placed > prevPlaced && now.turn === was.turn) out.push({ id: 'piece.place', ...v });

		// Collected earnings during Serve
		if (
			now.phase === 'serve' &&
			now.serving === s &&
			(p.thalers > prev.thalers || p.beer > prev.beer)
		) {
			out.push({ id: 'coin', ...v });
		}
	});

	if (now.turn > was.turn) out.push({ id: 'card.flip' });

	return out;
}
