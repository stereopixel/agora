/**
 * Per-browser preferences: theme, deck colours, seat shapes and whether to hide your address behind the relay. Stored in localStorage when it's available;
 * the page still works (with defaults) when it isn't. The theme is also applied before first paint by `static/theme.js`.
 */
import { DEFAULT_EFFECTS, DEFAULT_MUSIC, parseLevel, parseRepeats } from './audio/levels.js';
import { readStored, writeStored } from './storage.js';
export type Theme = 'system' | 'light' | 'dark';

const THEME = 'agora.theme';
const RELAY = 'agora.relayOnly';
const RULES = 'agora.rulesSize';
const MOTTOS = 'agora.hideMottos';
const CONFIRM = 'agora.confirmMoves';
const SHAPES = 'agora.seatShapes';
const SOUND = 'agora.sound';
const EFFECTS = 'agora.effects';
const MUSIC = 'agora.musicLevel';
const REPEATS = 'agora.musicRepeat';
const NEWS = 'agora.keepNews';
const SPEED = 'agora.motionSpeed';
const NOTIFY = 'agora.notifyTurns';
const ASKED = 'agora.notifyAsked';

/** How fast a table tells what happened (docs/motion.md), as the story's base pace. */
export const SPEEDS = { slow: 0.65, normal: 1, fast: 1.7 } as const;
export type Speed = keyof typeof SPEEDS;
export const parseSpeed = (v: string | null): Speed =>
	v === 'slow' || v === 'fast' ? v : 'normal';

const initialTheme = (): Theme => {
	const t = typeof window === 'undefined' ? null : readStored(THEME);
	return t === 'light' || t === 'dark' ? t : 'system';
};

export const prefs = $state({
	theme: initialTheme(),
	/** Connect only through the relay, so other players never see this browser's address. */
	relayOnly: typeof window !== 'undefined' && readStored(RELAY) === '1',
	/** Text size in the rules reader: 0, 1 (default) or 2. */
	rulesSize:
		typeof window === 'undefined'
			? 1
			: Math.min(2, Math.max(0, Number(readStored(RULES) ?? 1) || 0)),
	/** Hide every other player's motto. */
	hideMottos: typeof window !== 'undefined' && readStored(MOTTOS) === '1',
	/** A tap stages a move (a ghost on the board); a second tap or the button sends it. */
	confirmMoves: typeof window === 'undefined' || readStored(CONFIRM) !== '0',
	/** Draw each seat's shape (circle, square…) with its colour, so seats read without colour vision. */
	seatShapes: typeof window !== 'undefined' && readStored(SHAPES) === '1',
	/** How fast animations play at the table, for you alone. */
	speed: parseSpeed(typeof window === 'undefined' ? null : readStored(SPEED)),
	/** Keep what happened at the table (who got and lost what) until you dismiss it. */
	keepNews: typeof window !== 'undefined' && readStored(NEWS) === '1',
	/** Notify me when it's my move (online tables, tab in the background); see notify/. */
	notifyTurns: typeof window !== 'undefined' && readStored(NOTIFY) === '1',
	/** The table has asked once whether to notify; it never asks again. */
	notifyAsked: typeof window !== 'undefined' && readStored(ASKED) === '1',
	/** Play any sound at all: effects and music. */
	sound: typeof window === 'undefined' || readStored(SOUND) !== '0',
	/** How loud the game and its buttons are, 0–1. */
	effects: parseLevel(typeof window === 'undefined' ? null : readStored(EFFECTS), DEFAULT_EFFECTS),
	/** How loud the music is, 0–1. */
	music: parseLevel(typeof window === 'undefined' ? null : readStored(MUSIC), DEFAULT_MUSIC),
	/** The track repeated in each game (`music.ts` ids); a game not listed plays all in turn. */
	repeats: parseRepeats(typeof window === 'undefined' ? null : readStored(REPEATS))
});

export function setSound(on: boolean) {
	prefs.sound = on;
	writeStored(SOUND, on ? null : '0');
}

export function setEffects(level: number) {
	prefs.effects = level;
	writeStored(EFFECTS, level === DEFAULT_EFFECTS ? null : String(level));
}

export function setMusic(level: number) {
	prefs.music = level;
	writeStored(MUSIC, level === DEFAULT_MUSIC ? null : String(level));
}

/** Repeat one track in this game, or (null) play them all in turn. */
export function setRepeat(game: string, track: string | null) {
	if (track) prefs.repeats[game] = track;
	else delete prefs.repeats[game];
	writeStored(REPEATS, Object.keys(prefs.repeats).length ? JSON.stringify(prefs.repeats) : null);
}

/**
 * Turns move notifications on or off. Turning on asks the browser's permission (so call it from a
 * click); refused or unsupported, it stays off. Resolves to whether it ended up on.
 */
export async function setNotifyTurns(on: boolean): Promise<boolean> {
	if (on) {
		if (typeof Notification === 'undefined') return false;
		const p =
			Notification.permission === 'default'
				? await Notification.requestPermission()
				: Notification.permission;
		on = p === 'granted';
	}
	prefs.notifyTurns = on;
	writeStored(NOTIFY, on ? '1' : null);
	return on;
}

export function setNotifyAsked() {
	prefs.notifyAsked = true;
	writeStored(ASKED, '1');
}

export function setSpeed(speed: Speed) {
	prefs.speed = speed;
	writeStored(SPEED, speed === 'normal' ? null : speed);
}

export function setKeepNews(on: boolean) {
	prefs.keepNews = on;
	writeStored(NEWS, on ? '1' : null);
}

export function setSeatShapes(on: boolean) {
	prefs.seatShapes = on;
	writeStored(SHAPES, on ? '1' : null);
}

export function setRulesSize(size: number) {
	prefs.rulesSize = Math.min(2, Math.max(0, size));
	writeStored(RULES, prefs.rulesSize === 1 ? null : String(prefs.rulesSize));
}

export function setHideMottos(on: boolean) {
	prefs.hideMottos = on;
	writeStored(MOTTOS, on ? '1' : null);
}

export function setConfirmMoves(on: boolean) {
	prefs.confirmMoves = on;
	writeStored(CONFIRM, on ? null : '0');
}

export function setTheme(theme: Theme) {
	prefs.theme = theme;
	writeStored(THEME, theme === 'system' ? null : theme);
	const root = document.documentElement;
	if (theme === 'system') delete root.dataset.theme;
	else root.dataset.theme = theme;
}

export function setRelayOnly(on: boolean) {
	prefs.relayOnly = on;
	writeStored(RELAY, on ? '1' : null);
}
