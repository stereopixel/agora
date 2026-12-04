import { randomBytes } from '#lib/protocol/bytes.js';
import { MAX_PASSWORD } from '#lib/protocol/messages.js';

/** No 0/O, 1/I: codes are read aloud and typed on phones. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;

export function makeCode(len = CODE_LENGTH): string {
	const bytes = randomBytes(len);
	// 256 is a multiple of 32, so `% 32` is unbiased.
	return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** Uppercases and strips spaces and dashes, so "abc-de" and "ABC DE" both work. */
export function normalizeCode(input: string): string {
	return input.toUpperCase().replace(/[\s-]/g, '');
}

export function isValidCode(code: string): boolean {
	if (code.length !== CODE_LENGTH) return false;
	for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return false;
	return true;
}

/** A private table's password: easy to read aloud, ~50 bits ("k7qx-m2pd-hw"). */
export function makePassword(): string {
	const raw = makeCode(10).toLowerCase();
	return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
}

/** The password an invite link carries in its fragment (`#pw=…`: never sent to any server). */
export function passwordFromHash(hash: string): string {
	return (new URLSearchParams(hash.replace(/^#/, '')).get('pw') ?? '').slice(0, MAX_PASSWORD);
}

/** `#pw=…` for a link, or nothing for an open table. */
export function passwordHash(password: string | null | undefined): string {
	return password ? `#${new URLSearchParams({ pw: password })}` : '';
}
