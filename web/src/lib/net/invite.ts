/**
 * What an invite link says about its table: `/join?code=…&game=…&seats=…` and the settings. It
 * is only a preview for the invite page; the host says what the table really is. A password
 * travels separately, in the fragment (`room-code.ts`).
 */
import {
	configFromParams,
	configQuery,
	gameInfo,
	seatsOf,
	type GameId
} from '#lib/engine/index.js';
import { normalizeCode } from './room-code.js';

export interface Invite {
	code: string;
	/** Null for a bare code, typed rather than followed. */
	game: GameId | null;
	seats: number | undefined;
	config: Record<string, unknown>;
}

/** The query of an invite link (also what the room page is opened with). */
export function inviteQuery(invite: {
	code: string;
	game?: string | null;
	seats?: number;
	config?: Record<string, unknown>;
}): string {
	const { code, game, seats, config = {} } = invite;
	if (!game) return `code=${code}`;
	const size = seats ? `&seats=${seats}` : '';
	return `code=${code}&game=${game}${size}${configQuery(config as Record<string, string>)}`;
}

export function parseInvite(params: { get(key: string): string | null }): Invite {
	const code = normalizeCode(params.get('code') ?? '');
	const info = gameInfo(params.get('game') ?? '');
	if (!info) return { code, game: null, seats: undefined, config: {} };
	const n = Number(params.get('seats'));
	const config = configFromParams(info, params);
	const [min, max] = seatsOf(info, config);
	const fits = Number.isInteger(n) && n >= min && n <= max;
	return { code, game: info.id, seats: fits ? n : undefined, config };
}
