/**
 * This browser's player: name, avatar, title, motto and pinned achievements. Kept in
 * localStorage (`agora.profile`), sent to the table in the hello,
 * and checked again by everyone who receives it (`cleanProfile`). There is no account behind it:
 * export and import move it to another device.
 */
import { readStored, writeStored } from '#lib/storage.js';
import { randomAvatar } from './avatar.js';
import { cleanProfile, type PublicProfile } from './clean.js';

export { MAX_MOTTO, MAX_NAME, MAX_PINS, MAX_TITLE, cleanProfile, cleanText } from './clean.js';
export type { PublicProfile } from './clean.js';

const KEY = 'agora.profile';

function load(): PublicProfile & { fresh: boolean } {
	if (typeof window === 'undefined')
		return { name: '', avatar: '', title: '', motto: '', pins: [], fresh: false };
	let stored: unknown = null;
	try {
		stored = JSON.parse(readStored(KEY) ?? 'null');
	} catch {
		stored = null;
	}
	const p = cleanProfile(stored, '');
	const fresh = stored === null;
	if (!p.avatar) {
		// A new player gets a random avatar, kept so it doesn't change on the next visit.
		p.avatar = randomAvatar();
		writeStored(KEY, JSON.stringify(p));
	}
	return { ...p, fresh };
}

export const profile = $state(load());

function save() {
	writeStored(KEY, JSON.stringify(publicProfile()));
	profile.fresh = false;
}

export function updateProfile(change: Partial<PublicProfile>) {
	const next = cleanProfile({ ...publicProfile(), ...change }, '');
	if (change.name !== undefined) profile.name = next.name;
	if (change.avatar !== undefined) profile.avatar = next.avatar || profile.avatar;
	if (change.title !== undefined) profile.title = next.title;
	if (change.motto !== undefined) profile.motto = next.motto;
	if (change.pins !== undefined) profile.pins = next.pins;
	save();
}

/** What other players get to see. */
export function publicProfile(): PublicProfile {
	return {
		name: profile.name,
		avatar: profile.avatar,
		title: profile.title,
		motto: profile.motto,
		pins: [...profile.pins]
	};
}
