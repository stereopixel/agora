/**
 * Invite links carry only the 5-character room code (`/join?code=K7QXM`), never game details or
 * table settings: `/join` peeks the host live so links stay short and never go stale when the
 * host changes options in the lobby. A private table's password travels separately, in the
 * fragment (`room-code.ts`), which no server sees.
 */
import { normalizeCode } from './room-code.js';

export interface Invite {
	code: string;
}

/** The query of an invite link (`code=K7QXM`). */
export function inviteQuery(invite: string | { code: string }): string {
	const raw = typeof invite === 'string' ? invite : invite.code;
	return `code=${normalizeCode(raw)}`;
}

/** Reads the normalized room code from a `/join` URL (ignoring any legacy extra params). */
export function parseInvite(params: { get(key: string): string | null }): Invite {
	return { code: normalizeCode(params.get('code') ?? '') };
}
