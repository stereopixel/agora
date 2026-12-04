/**
 * Turns a finished table into a history entry for this browser (`history.ts`): who sat where,
 * how it ended for this seat, and the achievements the engine judged it earned. Pure, so tests
 * and the room page share it.
 */
import { expansionsOf, gameInfo, type Place } from '#lib/engine/index.js';
import type { RoomState } from '#lib/protocol/room.js';
import { ACHIEVEMENTS } from './achievements.js';
import type { HistoryEntry } from './history.js';

/** The entry for a finished game, or null while it's still going (or this isn't a seat). */
export function entryFor(
	rs: RoomState,
	opts: { practice: boolean; startedAt: number | null; now?: number }
): HistoryEntry | null {
	const snap = rs.snapshot;
	const room = rs.room;
	const me = rs.seat;
	if (!snap || !room || me === null || snap.stage.kind !== 'done') return null;
	const game = room.game as HistoryEntry['game'];
	const stage = snap.stage;
	const outcome = (snap.public as { outcome?: Place[] | null } | null)?.outcome ?? null;
	const left = stage.abandoned.includes(me) || stage.cheaters.includes(me);
	const clean =
		!stage.noContest && stage.abandoned.length === 0 && stage.cheaters.length === 0 && !!outcome;
	const mine = outcome?.find((p) => p.seat === me);
	const result: HistoryEntry['result'] = left
		? 'left'
		: clean && mine
			? mine.rank === 1
				? 'won'
				: 'placed'
			: 'void';
	// Only a game played to its end, with other people, earns anything.
	const known = new Set(ACHIEVEMENTS.filter((a) => a.game === game).map((a) => a.id));
	const earned =
		clean && !opts.practice ? (snap.achievements[me] ?? []).filter((id) => known.has(id)) : [];
	const now = opts.now ?? Date.now();
	const info = gameInfo(game);
	const expansions = info ? expansionsOf(info, room.config).map((x) => x.id) : [];
	return {
		id: room.id,
		game,
		expansions,
		at: now,
		length: opts.startedAt ? Math.max(0, now - opts.startedAt) : 0,
		practice: opts.practice,
		me,
		seats: Array.from({ length: room.seats }, (_, s) => {
			const p = rs.players.find((x) => x.seat === s);
			const place = outcome?.find((x) => x.seat === s);
			return {
				name: p?.name ?? `Player ${s + 1}`,
				avatar: p?.profile?.avatar ?? '',
				bot: p?.bot ?? false,
				score: place?.score ?? null,
				place: place?.rank ?? 0
			};
		}),
		result,
		earned
	};
}
