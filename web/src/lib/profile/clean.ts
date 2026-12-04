/**
 * What a profile may hold, checked the same way for this browser's own and for anyone else's.
 */
import { parseAvatar } from './avatar.js';

export interface PublicProfile {
	name: string;
	avatar: string;
	title: string;
	motto: string;
	/** Achievement ids, at most `MAX_PINS`. */
	pins: string[];
}

export const MAX_NAME = 24;
export const MAX_TITLE = 32;
export const MAX_MOTTO = 40;
export const MAX_PINS = 3;

/**
 * Plain text only: no control or direction-changing characters (they can flip how a line reads),
 * no links, collapsed spaces, capped.
 */
export function cleanText(raw: unknown, max: number): string {
	if (typeof raw !== 'string') return '';
	return raw
		.normalize('NFC')
		.replace(/\s+/g, ' ')
		.replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, '')
		.replace(/\b(?:https?:\/\/|www\.)\S*/gi, '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, max)
		.trim();
}

/** A profile as received from anyone: every field checked, anything odd dropped. */
export function cleanProfile(raw: unknown, fallbackName = 'Player'): PublicProfile {
	const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
	const pins = Array.isArray(r.pins)
		? r.pins
				.filter((p): p is string => typeof p === 'string' && /^[a-z]+\.[a-z0-9]{1,16}$/.test(p))
				.slice(0, MAX_PINS)
		: [];
	return {
		name: cleanText(r.name, MAX_NAME) || fallbackName,
		avatar: typeof r.avatar === 'string' && parseAvatar(r.avatar) ? r.avatar : '',
		title: cleanText(r.title, MAX_TITLE),
		motto: cleanText(r.motto, MAX_MOTTO),
		pins: [...new Set(pins)]
	};
}
