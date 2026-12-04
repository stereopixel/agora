import { describe, expect, test } from 'bun:test';
import {
	CODE_ALPHABET,
	CODE_LENGTH,
	isValidCode,
	makeCode,
	makePassword,
	normalizeCode,
	passwordFromHash,
	passwordHash
} from './room-code';

describe('room codes', () => {
	test('generated codes are valid', () => {
		for (let i = 0; i < 1000; i++) expect(isValidCode(makeCode())).toBe(true);
	});

	test('alphabet has no look-alike characters', () => {
		for (const ch of '01IO') expect(CODE_ALPHABET.includes(ch)).toBe(false);
		expect(CODE_ALPHABET.length).toBe(32);
	});

	test('normalize accepts lowercase, spaces and dashes', () => {
		expect(normalizeCode(' ab-cd e')).toBe('ABCDE');
	});

	test('rejects wrong length and look-alikes', () => {
		expect(isValidCode('ABCD')).toBe(false);
		expect(isValidCode('ABCDEF')).toBe(false);
		expect(isValidCode('ABCD0')).toBe(false);
		expect(isValidCode('ABCDO')).toBe(false);
		expect(CODE_LENGTH).toBe(5);
	});
});

describe('private table passwords', () => {
	test('a fresh password reads well and survives the round trip through a link', () => {
		const pw = makePassword();
		expect(pw).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{2}$/);
		expect(passwordFromHash(passwordHash(pw))).toBe(pw);
		expect(passwordFromHash(passwordHash('a b&c=d#é'))).toBe('a b&c=d#é');
		expect(passwordHash(null)).toBe('');
		expect(passwordFromHash('')).toBe('');
		expect(passwordFromHash('#pw=' + 'x'.repeat(100))).toHaveLength(64);
	});
});
