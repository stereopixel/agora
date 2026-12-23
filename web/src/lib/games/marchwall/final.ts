/** What each follower left on the map earned in the final count (R10), for looking at it after. Pure. */
import type { Event, Follower } from '#lib/engine/marchwall.js';
import { followerKey } from './told.js';

/**
 * Points by `followerKey`; 0 where another player had more, or the feature was worth nothing. A
 * feature pays a player once however many of theirs are on it, so only the first is numbered.
 */
export function finalPoints(
	events: readonly Event[],
	followers: readonly Follower[]
): Map<string, number> {
	const out = new Map(followers.map((f) => [followerKey(f), 0]));
	for (const e of events) {
		if (e.kind !== 'scored' || !e.last) continue;
		const on = new Set(e.members.map(followerKey));
		const paid = new Set<number>();
		for (const f of followers) {
			if (!on.has(followerKey(f)) || !e.seats.includes(f.seat)) continue;
			if (paid.has(f.seat)) out.delete(followerKey(f));
			else out.set(followerKey(f), e.points);
			paid.add(f.seat);
		}
	}
	return out;
}
