/**
 * The music under a table (pure: `music.svelte.ts` plays it). Each game names tracks that fit its
 * world (`MUSIC`); they play in a new order at each table. Built by `web/scripts/sfx/music.ts`.
 */
import type { GameId } from '../engine/index.js';
import { TRACKS, type TrackId } from './tracks.js';

export interface Track {
	/** Stored when a player repeats it, so keep it once shipped. */
	id: string;
	title: string;
	/** Who wrote it, credited in Settings. */
	by: string;
	/** Served path. */
	src: string;
}

const list = (...ids: TrackId[]): Track[] =>
	ids.map((id) => ({ id, title: TRACKS[id].title, by: TRACKS[id].by, src: `/music/${id}.mp3` }));

export const MUSIC: Readonly<Record<GameId, readonly Track[]>> = {
	// deep space
	driftwake: list(
		'observing',
		'outthere',
		'deadship',
		'singularity',
		'gravity',
		'pondering',
		'universe'
	),
	// a harbour town
	quayside: list('merchants', 'seaside', 'cruise', 'barque', 'seasong', 'faraway'),
	// settling an island
	emberholm: list('explore', 'grasslands', 'seasong', 'harvest', 'field', 'north'),
	// the woods
	briarwood: list('glade', 'field', 'winged', 'hope', 'meadows', 'fire'),
	// medieval country
	marchwall: list('market', 'minstrel', 'dowland', 'lament', 'chant', 'explore', 'north'),
	// a busy tavern
	taproom: list('inn', 'feast', 'rejoicing', 'tavern', 'pub', 'bard', 'minstrel'),
	// crossing the continent by rail
	mainline: list('faraway', 'cruise', 'merchants', 'seaside', 'meadows', 'winged', 'harvest'),
	// the ancient world: stand-ins until its tracks are picked by ear
	colossi: list('chant', 'lament', 'observing'),
	// a stand-in, Briarwood's: the tracks are still to be picked by ear
	hedgerow: list('glade', 'field', 'winged', 'hope', 'meadows', 'fire')
};

/** `tracks` in a random order (`random` as `Math.random`). */
export function shuffled(tracks: readonly Track[], random: () => number): Track[] {
	const out = [...tracks];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[out[i], out[j]] = [out[j]!, out[i]!];
	}
	return out;
}

/** What plays after `at`: the repeated track if there is one, else the next in order, round and round. */
export function follow(
	order: readonly Track[],
	at: Track | null,
	repeat: string | undefined
): Track {
	return (
		order.find((t) => t.id === repeat) ??
		order[(order.findIndex((t) => t.id === at?.id) + 1) % order.length]!
	);
}

/** Music drops this much (as a gain) while a story is told, so its sounds come through. */
export const DUCK = 0.65;
/** Seconds music takes to fade in or out. */
export const FADE = 1.5;
/** Seconds of quiet between two tracks. */
export const GAP = 2.5;

export interface MusicState {
	/** The whole site's sound is on. */
	sound: boolean;
	/** The Music setting, 0–1. */
	level: number;
	hidden: boolean;
	unlocked: boolean;
	ducked: boolean;
}

/** How loud music should be now (0: silent, and nothing downloads if it hasn't yet). */
export function musicGain(s: MusicState): number {
	if (!s.sound || s.hidden || !s.unlocked) return 0;
	return s.level * (s.ducked ? DUCK : 1);
}
