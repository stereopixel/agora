/**
 * Plays a table's music (`music.ts`): one track after another, streamed from an `<audio>` element
 * (minutes of it would be too big to decode). It fades in and out, follows the Music level live,
 * pauses where it was while the page is hidden, and downloads nothing until it is wanted.
 */
import { prefs } from '../prefs.svelte.js';
import type { GameId } from '../engine/index.js';
import { FADE, GAP, MUSIC, follow, musicGain, shuffled, type Track } from './music.js';
import { audio, sfx } from './browser.svelte.js';
import { audioContext, output } from './graph.js';

/** What the table plays, so Settings can name it, skip it and keep it. */
export const musicNow = $state<{
	game: GameId | null;
	track: Track | null;
	skip: () => void;
}>({ game: null, track: null, skip: () => {} });

class Jukebox {
	#el: HTMLAudioElement | null = null;
	#gain: GainNode | null = null;
	#level = 0;
	/** Pauses the element once it has faded out. */
	#rest: ReturnType<typeof setTimeout> | undefined;
	/** The quiet between two tracks: running, the next one starts by itself. */
	#gap: ReturnType<typeof setTimeout> | undefined;

	constructor(
		readonly order: readonly Track[],
		readonly repeats: () => string | undefined,
		readonly onTrack: (t: Track) => void
	) {}
	#at: Track | null = null;

	/** Fade to `level`; at 0 it pauses, and goes on from there when wanted again. */
	set(level: number) {
		if (level === this.#level) return;
		this.#level = level;
		clearTimeout(this.#rest);
		if (level > 0) {
			if (!this.#el) this.#begin();
			else if (this.#el.paused && !this.#el.ended) void this.#el.play().catch(() => {});
		}
		if (!this.#gain) return;
		const c = audioContext();
		const g = this.#gain.gain;
		g.cancelScheduledValues(c.currentTime);
		g.setValueAtTime(g.value, c.currentTime);
		g.linearRampToValueAtTime(level, c.currentTime + FADE);
		if (level === 0) this.#rest = setTimeout(() => this.#el?.pause(), FADE * 1000);
	}

	#begin() {
		const c = audioContext();
		const el = new Audio();
		el.preload = 'auto';
		this.#gain = c.createGain();
		this.#gain.gain.value = 0;
		c.createMediaElementSource(el).connect(this.#gain).connect(output());
		// a breath between tracks, so one ending isn't trodden on by the next
		el.addEventListener('ended', () => {
			clearTimeout(this.#gap);
			this.#gap = setTimeout(
				() => this.#play(follow(this.order, this.#at, this.repeats())),
				GAP * 1000
			);
		});
		this.#el = el;
		const kept = this.order.find((t) => t.id === this.repeats());
		this.#play(kept ?? this.order[0]!);
	}

	#play(t: Track) {
		if (!this.#el) return;
		this.#at = t;
		this.onTrack(t);
		this.#el.src = t.src;
		if (this.#level > 0) void this.#el.play().catch(() => {});
	}

	/** On to the next track, whatever is being repeated. */
	skip() {
		clearTimeout(this.#gap);
		if (this.#el) this.#play(follow(this.order, this.#at, undefined));
	}

	dispose() {
		clearTimeout(this.#rest);
		clearTimeout(this.#gap);
		this.#gain?.disconnect();
		if (this.#el) {
			this.#el.pause();
			this.#el.removeAttribute('src');
			this.#el.load();
		}
		this.#el = this.#gain = null;
	}
}

/**
 * Plays the game's music for as long as the calling component lives. `ducked` says when a story is
 * being told (the music dips under it).
 */
export function useMusic(game: GameId, ducked: () => boolean = () => false) {
	if (typeof window === 'undefined') return;
	sfx(); // registers the unlock on the first tap
	let hidden = $state(document.hidden);
	const box = new Jukebox(
		shuffled(MUSIC[game], Math.random),
		() => prefs.repeats[game],
		(t) => (musicNow.track = t)
	);
	$effect(() => {
		box.set(
			musicGain({
				sound: prefs.sound,
				level: prefs.music,
				hidden,
				unlocked: audio.unlocked,
				ducked: ducked()
			})
		);
	});
	$effect(() => {
		const onVisible = () => (hidden = document.hidden);
		document.addEventListener('visibilitychange', onVisible);
		musicNow.game = game;
		musicNow.skip = () => box.skip();
		return () => {
			document.removeEventListener('visibilitychange', onVisible);
			box.dispose();
			if (musicNow.game === game) {
				musicNow.game = musicNow.track = null;
				musicNow.skip = () => {};
			}
		};
	});
}
