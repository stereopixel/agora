/**
 * Per-browser preferences: theme, deck colours, seat shapes and whether to hide your address behind the relay. Stored in localStorage when it's available;
 * the page still works (with defaults) when it isn't. The theme is also applied before first paint by `static/theme.js`.
 */
import type { Bus } from './audio/cue.js';
import { ALL_TRACKS, DEFAULT_AMBIENCE } from './audio/beds.js';
import { DEFAULT_MIX, parseChoices, parseMix } from './audio/mix.js';
import { readStored, writeStored } from './storage.js';
export type Theme = 'system' | 'light' | 'dark';

const THEME = 'agora.theme';
const RELAY = 'agora.relayOnly';
const RULES = 'agora.rulesSize';
const MOTTOS = 'agora.hideMottos';
const CONFIRM = 'agora.confirmMoves';
const SHAPES = 'agora.seatShapes';
const SOUND = 'agora.sound';
const VOLUME = 'agora.volume';
const MIX = 'agora.mix';
const MUSIC = 'agora.music';
const AMBIENCE = 'agora.ambience';
const NEWS = 'agora.keepNews';
const NOTIFY = 'agora.notifyTurns';
const ASKED = 'agora.notifyAsked';

/** Default master loudness (0–1): quiet enough not to startle. */
export const DEFAULT_VOLUME = 0.8;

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
	/** Keep what happened at the table (who got and lost what) until you dismiss it. */
	keepNews: typeof window !== 'undefined' && readStored(NEWS) === '1',
	/** Notify me when it's my move (online tables, tab in the background); see notify/. */
	notifyTurns: typeof window !== 'undefined' && readStored(NOTIFY) === '1',
	/** The table has asked once whether to notify; it never asks again. */
	notifyAsked: typeof window !== 'undefined' && readStored(ASKED) === '1',
	/** Play sound at the table. */
	sound: typeof window === 'undefined' || readStored(SOUND) !== '0',
	/** Master loudness, 0–1. */
	volume:
		typeof window === 'undefined'
			? DEFAULT_VOLUME
			: Math.min(1, Math.max(0, Number(readStored(VOLUME) ?? DEFAULT_VOLUME) || 0)),
	/** Each channel's loudness under the master volume: game, interface, ambience, music. */
	mix: parseMix(typeof window === 'undefined' ? null : readStored(MIX)),
	/** The music track kept per game (`beds.ts` track ids); a game not listed plays all in turn. */
	music: parseChoices(typeof window === 'undefined' ? null : readStored(MUSIC)),
	/** The ambience loop kept per game (`beds.ts` ambience ids); a game not listed uses its default. */
	ambience: parseChoices(typeof window === 'undefined' ? null : readStored(AMBIENCE))
});

export function setSound(on: boolean) {
	prefs.sound = on;
	writeStored(SOUND, on ? null : '0');
}

export function setVolume(volume: number) {
	prefs.volume = Math.min(1, Math.max(0, volume));
	writeStored(VOLUME, prefs.volume === DEFAULT_VOLUME ? null : String(prefs.volume));
}

export function setMix(bus: Bus, level: number) {
	prefs.mix[bus] = Math.min(1, Math.max(0, level));
	const changed = (Object.keys(DEFAULT_MIX) as Bus[]).some((b) => prefs.mix[b] !== DEFAULT_MIX[b]);
	writeStored(MIX, changed ? JSON.stringify(prefs.mix) : null);
}

/** Keep one game's music to one track, or (`ALL_TRACKS`) play them all in turn. */
export function setMusic(game: string, track: string) {
	if (track === ALL_TRACKS) delete prefs.music[game];
	else prefs.music[game] = track;
	writeStored(MUSIC, Object.keys(prefs.music).length ? JSON.stringify(prefs.music) : null);
}

/** Pick a game's ambience loop, or (`DEFAULT_AMBIENCE`) use its default. */
export function setAmbience(game: string, track: string) {
	if (track === DEFAULT_AMBIENCE) delete prefs.ambience[game];
	else prefs.ambience[game] = track;
	writeStored(AMBIENCE, Object.keys(prefs.ambience).length ? JSON.stringify(prefs.ambience) : null);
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
