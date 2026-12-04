/**
 * The sound player every game shares (pure: `browser.svelte.ts` has the browser's instance). It knows nothing about games: a game loads its pack and
 * plays cues. Audio is pre-rendered (`static/sfx/`), decoded once, and played through a
 * `Backend` (WebAudio in the browser, a recorder in tests).
 *
 * Browsers only start audio after a gesture, so the singleton unlocks on the first tap or key.
 * Nothing plays when sound is off or the volume is 0, and a failed load only means silence.
 */
import type { Cue } from './cue.js';
import { packUrl, type Format, type Manifest, type Sprite } from './manifest.js';

/** What the player needs from the platform. */
export interface Backend {
	/** The format this platform plays. */
	format(): Format;
	/** Starts audio if a gesture allows it. */
	resume(): Promise<void>;
	decode(data: ArrayBuffer): Promise<unknown>;
	play(
		buffer: unknown,
		sprite: Sprite,
		opts: { gain: number; pan: number; rate: number; delay: number }
	): void;
}

export interface Source {
	json(url: string): Promise<unknown>;
	bytes(url: string): Promise<ArrayBuffer>;
}

export interface SfxOptions {
	backend: Backend;
	source: Source;
	/** Whether sound is wanted, and how loud (read at every play). */
	enabled: () => boolean;
	volume: () => number;
	/** Seconds; the same sound inside this is skipped (a burst of identical events is one sound). */
	minGap?: number;
	/** Most sounds ringing at once. */
	maxVoices?: number;
	now?: () => number;
}

interface Loaded {
	buffer: unknown;
	sprites: Record<string, Sprite>;
}

export class Sfx {
	readonly #o: SfxOptions;
	readonly #packs = new Map<string, Promise<Loaded | null>>();
	readonly #sprites = new Map<string, { buffer: unknown; sprite: Sprite }>();
	readonly #last = new Map<string, number>();
	#ringing: number[] = [];

	constructor(opts: SfxOptions) {
		this.#o = opts;
	}

	/** Fetches and decodes a pack once; resolves when it is ready (or has failed: then it stays silent). */
	load(pack: string): Promise<void> {
		let p = this.#packs.get(pack);
		if (!p) {
			p = this.#fetch(pack).catch(() => null);
			this.#packs.set(pack, p);
		}
		return p.then(() => {});
	}

	async #fetch(pack: string): Promise<Loaded | null> {
		const { backend, source } = this.#o;
		const m = (await source.json(packUrl(pack, 'manifest.json'))) as Manifest;
		const file = m.files[backend.format()];
		const buffer = await backend.decode(await source.bytes(packUrl(pack, file)));
		for (const [id, sprite] of Object.entries(m.sprites)) this.#sprites.set(id, { buffer, sprite });
		return { buffer, sprites: m.sprites };
	}

	/** Call from a user gesture. */
	unlock(): Promise<void> {
		return this.#o.backend.resume();
	}

	/** Plays a cue if sound is on and its pack is loaded; returns whether it started. */
	play(cue: Cue): boolean {
		const { enabled, volume, minGap = 0.04, maxVoices = 8, backend } = this.#o;
		const now = (this.#o.now ?? (() => performance.now() / 1000))();
		const vol = volume();
		if (!enabled() || vol <= 0) return false;
		const entry = this.#sprites.get(cue.id);
		if (!entry) return false;
		const last = this.#last.get(cue.id);
		if (last !== undefined && now - last < minGap) return false;
		this.#ringing = this.#ringing.filter((end) => end > now);
		if (this.#ringing.length >= maxVoices) return false;
		const delay = cue.delay ?? 0;
		const rate = cue.rate ?? 1;
		this.#last.set(cue.id, now);
		this.#ringing.push(now + delay + entry.sprite.dur / rate);
		backend.play(entry.buffer, entry.sprite, {
			gain: Math.min(1, Math.max(0, (cue.gain ?? 1) * vol)),
			pan: Math.min(1, Math.max(-1, cue.pan ?? 0)),
			rate,
			delay
		});
		return true;
	}

	/** Plays several cues from one burst. */
	playAll(cues: readonly Cue[]) {
		for (const c of cues) this.play(c);
	}
}
