/**
 * Plays a table's bed (`beds.ts`): the ambience as a gapless decoded loop, music streamed from
 * an `<audio>` element (minutes of it would be too big to decode). Both fade in and out, follow the
 * channel sliders live, drop out while the page is hidden, and are fetched only once wanted.
 */
import { prefs } from '../prefs.svelte.js';
import type { GameId } from '../engine/index.js';
import {
	ALL_TRACKS,
	AMBIENCES,
	BEDS,
	DEFAULT_AMBIENCE,
	FADE,
	bedGains,
	playlist,
	resolveAmbience,
	type Track
} from './beds.js';
import { audio, sfx } from './browser.svelte.js';
import { audioContext, audioFormat, output } from './graph.js';

/** One loop on its own gain, started on the first wanted level and faded from then on. */
class Voice {
	#gain: GainNode | null = null;
	#stop: (() => void) | null = null;
	#loading = false;
	#level = 0;
	#timer: ReturnType<typeof setTimeout> | null = null;

	constructor(readonly start: (into: GainNode) => Promise<() => void>) {}

	set(level: number) {
		if (level === this.#level) return;
		this.#level = level;
		if (level > 0 && !this.#stop && !this.#loading) void this.#begin();
		if (!this.#gain) return;
		const c = audioContext();
		const g = this.#gain.gain;
		g.cancelScheduledValues(c.currentTime);
		g.setValueAtTime(g.value, c.currentTime);
		g.linearRampToValueAtTime(level, c.currentTime + FADE);
		if (this.#timer) clearTimeout(this.#timer);
		// silent for a whole fade: let it go (it restarts, from the top, when wanted again)
		this.#timer =
			level === 0 ? setTimeout(() => this.#level === 0 && this.#end(), FADE * 1000 + 100) : null;
	}

	async #begin() {
		this.#loading = true;
		try {
			const c = audioContext();
			const gain = c.createGain();
			gain.gain.value = 0;
			gain.connect(output());
			const stop = await this.start(gain);
			this.#gain = gain;
			this.#stop = () => {
				stop();
				gain.disconnect();
			};
			const level = this.#level;
			this.#level = -1;
			this.set(level);
		} catch {
			// a missing or broken loop is only silence
		} finally {
			this.#loading = false;
		}
	}

	#end() {
		this.#stop?.();
		this.#stop = null;
		this.#gain = null;
	}

	/** Start again from the top (a new choice of track), at the level it was playing at. */
	restart() {
		const level = this.#level;
		this.dispose();
		this.set(level);
	}

	dispose() {
		if (this.#timer) clearTimeout(this.#timer);
		this.#level = 0;
		this.#end();
	}
}

/** Decoded ambiences, kept so coming back to the tab doesn't fetch and decode them again. */
const decoded = new Map<string, Promise<AudioBuffer>>();

async function decode(url: string): Promise<AudioBuffer> {
	const res = await fetch(`${url}.${audioFormat()}`);
	return audioContext().decodeAudioData(await res.arrayBuffer());
}

/** The ambience: fetched and decoded once per URL, looped without a seam (`pick` read when it starts). */
const bufferLoop = (pick: () => string | null) => async (into: GainNode) => {
	const url = pick();
	if (!url) return () => {};
	const c = audioContext();
	let p = decoded.get(url);
	if (!p) {
		p = decode(url);
		decoded.set(url, p);
		p.catch(() => decoded.delete(url));
	}
	const buffer = await p;
	const src = c.createBufferSource();
	src.buffer = buffer;
	src.loop = true;
	src.connect(into);
	src.start();
	return () => {
		src.stop();
		src.disconnect();
	};
};

/** Music: tracks streamed in turn, round and round (`urls` read when it starts). */
const streamLoop = (playing: () => readonly string[]) => async (into: GainNode) => {
	const urls = playing();
	const c = audioContext();
	const el = new Audio();
	el.preload = 'auto';
	let i = 0;
	const next = () => {
		el.src = `${urls[i % urls.length]}.${audioFormat()}`;
		i++;
		void el.play().catch(() => {});
	};
	el.loop = urls.length === 1;
	el.addEventListener('ended', next);
	const node = c.createMediaElementSource(el);
	node.connect(into);
	next();
	return () => {
		el.removeEventListener('ended', next);
		node.disconnect();
		el.pause();
		el.removeAttribute('src');
		el.load();
	};
};

/** The game whose bed is playing and its tracks/ambiences, so Settings can offer both choices. */
export const bedNow = $state<{
	game: string | null;
	tracks: readonly Track[];
	ambiences: readonly Track[];
	defaultAmb: string | null;
}>({
	game: null,
	tracks: [],
	ambiences: [],
	defaultAmb: null
});

/**
 * Starts the game's bed for as long as the calling component lives. `ducked` says when a beat card
 * is up (music dips under it).
 */
export function useBed(game: GameId, ducked: () => boolean = () => false) {
	const bed = BEDS[game];
	if (!bed || typeof window === 'undefined') return;
	sfx(); // registers the unlock on the first tap
	let hidden = $state(document.hidden);
	const onVisible = () => (hidden = document.hidden);
	const ambChoice = () => prefs.ambience[game] ?? DEFAULT_AMBIENCE;
	const amb = bed.amb
		? new Voice(bufferLoop(() => resolveAmbience(AMBIENCES, bed.amb, ambChoice())))
		: null;
	let chosenAmb = ambChoice();
	$effect(() => {
		if (ambChoice() === chosenAmb) return;
		chosenAmb = ambChoice();
		amb?.restart();
	});
	const tracks = bed.music ?? [];
	const start = Math.floor(Math.random() * tracks.length);
	const choice = () => prefs.music[game] ?? ALL_TRACKS;
	const music = tracks.length
		? new Voice(streamLoop(() => playlist(tracks, choice(), start)))
		: null;
	let chosen = choice();
	$effect(() => {
		// a new pick starts it again, on the new track (or all of them)
		if (choice() === chosen) return;
		chosen = choice();
		music?.restart();
	});
	$effect(() => {
		const g = bedGains({
			sound: prefs.sound,
			volume: prefs.volume,
			mix: prefs.mix,
			hidden,
			unlocked: audio.unlocked,
			ducked: ducked()
		});
		amb?.set(g.amb);
		music?.set(g.music);
	});
	$effect(() => {
		document.addEventListener('visibilitychange', onVisible);
		bedNow.game = game;
		bedNow.tracks = tracks;
		bedNow.ambiences = bed.amb ? AMBIENCES : [];
		bedNow.defaultAmb = bed.amb ?? null;
		return () => {
			if (bedNow.game === game) {
				bedNow.game = null;
				bedNow.tracks = [];
				bedNow.ambiences = [];
				bedNow.defaultAmb = null;
			}
			document.removeEventListener('visibilitychange', onVisible);
			amb?.dispose();
			music?.dispose();
		};
	});
}
