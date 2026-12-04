/** How a Driftwake game's end reads: a forfeit or a solo score in place of the usual words. Pure. */
import type { PublicView } from '#lib/engine/driftwake.js';
import { RULES, soloRank } from './data.js';

export function endingOf<
	E extends { headline: string; message: string | null; tone: 'alert' | 'win' | 'neutral' }
>(e: E | null, pub: PublicView, name: (seat: number) => string) {
	if (!e || !pub.outcome) return e;
	if (pub.revoked !== null && pub.revoked !== undefined)
		return {
			...e,
			headline: 'A broken promise',
			message: `${name(pub.revoked)} claimed a hand they did not hold and forfeits.`,
			tone: 'alert' as const
		};
	if (pub.mode === 'solo' && pub.score !== null && pub.score !== undefined)
		return {
			...e,
			headline: soloRank(pub.score),
			message: `You scored ${pub.score} in ${RULES.soloRounds} rounds.`
		};
	return e;
}
