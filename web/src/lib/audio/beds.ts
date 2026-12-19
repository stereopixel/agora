/**
 * Ambience and music: the long loops under a table (pure: `beds.svelte.ts` plays them). A game
 * names its bed (`BEDS`); what is heard follows the settings. A loop is fetched only once it is
 * wanted: sound on, its channel above 0, the page visible and audio unlocked by a tap.
 */
import type { GameId } from '../engine/index.js';
import type { Bus } from './cue.js';

/** A loop (music track or ambience) a player can pick in Settings. */
export interface Track {
	/** Stored as the player's choice, so keep it once shipped. */
	id: string;
	/** Shown in Settings. */
	title: string;
	/** Served path without its extension (the player picks ogg or mp3). */
	src: string;
}

/** Shared ambience loops available to pick in Settings. */
export const AMBIENCES: readonly Track[] = [
	{ id: 'woodland', title: 'Woodland Birds', src: '/sfx/briarwood/amb' },
	{ id: 'countryside', title: 'Open Countryside', src: '/sfx/marchwall/amb' },
	{ id: 'harbour', title: 'Harbour Breeze', src: '/sfx/quayside/amb' }
];

/** The stored choice meaning "use this game's default ambience". */
export const DEFAULT_AMBIENCE = 'default';

/** A game's loops, served from `static/` (`/sfx/<pack>/amb.*`, `/music/<game>/*`). */
export interface Bed {
	/** The game's default ambience id (from `AMBIENCES`). */
	amb?: string;
	/** The game's music: by default all of it, in turn; a player may keep to one (`playlist`). */
	music?: readonly Track[];
}

/** Each game's bed. A game not listed is silent between its sounds. */
export const BEDS: Readonly<Partial<Record<GameId, Bed>>> = {
	briarwood: {
		amb: 'woodland',
		music: [
			{ id: 'glade', title: 'Beautiful Forest', src: '/music/briarwood/glade' },
			{ id: 'bard', title: "The Bard's Tale", src: '/music/briarwood/bard' },
			{ id: 'fire', title: 'A Small Fire Will Do', src: '/music/briarwood/fire' },
			{ id: 'north', title: 'Northumberland', src: '/music/briarwood/north' }
		]
	},
	marchwall: {
		amb: 'countryside',
		music: [
			{ id: 'minstrel', title: 'Minstrel Dance', src: '/music/marchwall/minstrel' },
			{ id: 'explore', title: 'Exploration', src: '/music/marchwall/explore' },
			{ id: 'bard', title: "The Bard's Tale", src: '/music/briarwood/bard' },
			{ id: 'chant', title: 'Chant', src: '/music/marchwall/chant' }
		]
	},
	emberholm: {
		amb: 'harbour',
		music: [
			{ id: 'explore', title: 'Exploration', src: '/music/marchwall/explore' },
			{ id: 'minstrel', title: 'Minstrel Dance', src: '/music/marchwall/minstrel' },
			{ id: 'north', title: 'Northumberland', src: '/music/briarwood/north' },
			{ id: 'bard', title: "The Bard's Tale", src: '/music/briarwood/bard' }
		]
	},
	quayside: {
		amb: 'harbour',
		music: [
			{ id: 'explore', title: 'Exploration', src: '/music/marchwall/explore' },
			{ id: 'north', title: 'Northumberland', src: '/music/briarwood/north' },
			{ id: 'fire', title: 'A Small Fire Will Do', src: '/music/briarwood/fire' }
		]
	},
	taproom: {
		amb: 'countryside',
		music: [
			{ id: 'bard', title: "The Bard's Tale", src: '/music/briarwood/bard' },
			{ id: 'fire', title: 'A Small Fire Will Do', src: '/music/briarwood/fire' },
			{ id: 'minstrel', title: 'Minstrel Dance', src: '/music/marchwall/minstrel' },
			{ id: 'north', title: 'Northumberland', src: '/music/briarwood/north' }
		]
	},
	driftwake: {
		amb: 'harbour',
		music: [
			{ id: 'explore', title: 'Exploration', src: '/music/marchwall/explore' },
			{ id: 'north', title: 'Northumberland', src: '/music/briarwood/north' },
			{ id: 'fire', title: 'A Small Fire Will Do', src: '/music/briarwood/fire' }
		]
	}
};

/** The stored choice meaning "every track in turn" (also what any unknown choice falls back to). */
export const ALL_TRACKS = 'all';

/**
 * Which ambience file to loop: the player's pick if it exists, otherwise the game's default
 * ambience (`defaultId`), or `null` if neither resolves.
 */
export function resolveAmbience(
	ambiences: readonly Track[],
	defaultId: string | undefined,
	choice: string | undefined
): string | null {
	const picked =
		choice && choice !== DEFAULT_AMBIENCE ? ambiences.find((a) => a.id === choice) : undefined;
	if (picked) return picked.src;
	return defaultId ? (ambiences.find((a) => a.id === defaultId)?.src ?? null) : null;
}

/**
 * What to play, in order, round and round: the chosen track alone, or every track starting from
 * `start` (a different one each table, so the first minutes aren't always the same).
 */
export function playlist(tracks: readonly Track[], choice: string, start: number): string[] {
	const one = tracks.find((t) => t.id === choice);
	if (one) return [one.src];
	const n = tracks.length;
	return tracks.map((_, i) => tracks[(((start + i) % n) + n) % n].src);
}

/** Music drops this much (as a gain) while a beat card is up, so the beat's sound comes through. */
export const DUCK = 0.5;

/** Seconds a loop takes to fade in or out. */
export const FADE = 1.5;

export interface BedState {
	sound: boolean;
	volume: number;
	mix: Record<Bus, number>;
	hidden: boolean;
	unlocked: boolean;
	ducked: boolean;
}

/** How loud each loop should be now (0: silent, and not fetched if it hasn't been). */
export function bedGains(s: BedState): { amb: number; music: number } {
	if (!s.sound || s.hidden || !s.unlocked) return { amb: 0, music: 0 };
	return {
		amb: s.volume * s.mix.amb,
		music: s.volume * s.mix.music * (s.ducked ? DUCK : 1)
	};
}
