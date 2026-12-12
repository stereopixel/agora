/**
 * What Quayside sounds like, from public information only, so every seat hears the same table.
 * Quayside's view has no event list, so the cues come from what changed between two views
 * (`cuesFor`), and each business's year-end income sounds with its beat (`beatCues`). Pure: the
 * table plays what these return. Your own doings are full volume and centred; others' are quieter
 * and panned.
 */
import { outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { PublicView } from '#lib/engine/quayside.js';
import type { Beat } from './beats.svelte.js';

/** Quayside's own pack (besides the shared `ui` one). */
export const PACK = 'quayside';

const who = voiceOf;

/** The part of a view the cues read. */
export type Heard = Pick<
	PublicView,
	'seats' | 'year' | 'lots' | 'shops' | 'offers' | 'deals' | 'outcome'
>;

/** Each scoring business or single-shop wave: a crisp coin cue (double chime for a completed business). */
export function beatCues(beat: Beat, me: number, seats = 4): Cue[] {
	const v = who(beat.owner, me, seats);
	if (beat.kind === 'business') {
		const complete = beat.lots.length >= beat.full;
		return [
			{ id: 'coin', ...v, delay: 0.08 },
			...(complete ? [{ id: 'coin', ...v, rate: 1.22, delay: 0.22 }] : [])
		];
	}
	return beat.items.length ? [{ id: 'coin', ...v, delay: 0.08 }] : [];
}

/**
 * Cues for what changed from `was` to `now`, oldest first: nothing for the first view or when the
 * game went back, so a reload is silent. The year's income is a beat (`beatCues`), not sounded here.
 */
export function cuesFor(was: Heard | null, now: Heard, me: number): Cue[] {
	if (!was || now.year < was.year) return [];
	const seats = now.seats;
	const out: Cue[] = [];

	if (!was.outcome && now.outcome) {
		const place = now.outcome.find((p) => p.seat === me);
		return [outcomeCue(place?.rank === 1)];
	}

	// a deal struck (settled offers are recorded in `deals`)
	if (now.deals.length > was.deals.length) {
		const d = now.deals[now.deals.length - 1].offer;
		out.push({ id: 'quayside.deal', ...who(d.from, me, seats) });
	}

	// shops built: sealed builds open together, so several seats at once is one reveal
	const built = now.shops.map((n, s) => n - (was.shops[s] ?? 0));
	const builders = built.flatMap((n, s) => (n > 0 ? [s] : []));
	if (builders.length > 1) out.push({ id: 'quayside.reveal' });
	for (const s of builders) out.push({ id: 'piece.place', ...who(s, me, seats) });

	// an offer that wants an answer from you, or is open to anyone
	const before = new Set(was.offers.map((o) => o.id));
	const arrived = now.offers.find(
		(o) => !before.has(o.id) && o.from !== me && (o.to === me || o.to === null)
	);
	if (arrived) out.push({ id: 'quayside.offer', ...who(arrived.from, me, seats) });

	// deeds kept: lots change hands from the bank
	const owned = (v: Heard) => v.lots.filter((l) => l.owner !== null).length;
	if (!builders.length && owned(now) > owned(was)) out.push({ id: 'card.flip' });

	if (now.year > was.year) out.push({ id: 'quayside.year' });
	return out;
}
