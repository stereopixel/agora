/**
 * The sound player every game shares (pure: `browser.svelte.ts` has the browser's instance). It knows nothing about games: a game loads its pack and
 * plays cues. Audio is pre-rendered (`static/sfx/`), decoded once, and played through a
 * `Backend` (WebAudio in the browser, a recorder in tests).
 *
 * Browsers only start audio after a gesture, so the singleton unlocks on the first tap or key.
 * Nothing plays when sound is off or the volume is 0, and a failed load only means silence.
 */
import { busOf, type Bus, type Cue } from './cue.js';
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
	/** Whether sound is wanted, and how loud overall (read at every play). */
	enabled: () => boolean;
	volume: () => number;
	/** How loud one channel is, 0–1 (read at every play). Default: every channel at 1. */
	mix?: (bus: Bus) => number;
	/** Most a sound's pitch wanders when its cue sets no rate (0.03 is ±3%). Default 0.03. */
	jitter?: number;
	/** Seeds the variant and pitch choices, so a test hears the same thing every run. */
	seed?: number;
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

/** A sound's id without its variant: `briarwood.march#2` is `briarwood.march`. */
export const baseId = (id: string) => id.replace(/#\d+$/, '');

export class Sfx {
	readonly #o: SfxOptions;
	readonly #packs = new Map<string, Promise<Loaded | null>>();
	/** Every variant of a sound, by its base id. */
	readonly #sprites = new Map<string, { buffer: unknown; sprite: Sprite }[]>();
	readonly #last = new Map<string, number>();
	/** The variant each sound played last, so the next one is different. */
	readonly #lastVariant = new Map<string, number>();
	#ringing: number[] = [];
	#rand: number;

	constructor(opts: SfxOptions) {
		this.#o = opts;
		this.#rand = (opts.seed ?? 0x9e3779b9) >>> 0 || 1;
	}

	/** Seeded xorshift in [0, 1). */
	#random(): number {
		let x = this.#rand;
		x ^= x << 13;
		x >>>= 0;
		x ^= x >>> 17;
		x ^= x << 5;
		x >>>= 0;
		this.#rand = x || 1;
		return x / 0x100000000;
	}

	/** How many variants a loaded sound has (0 when it isn't loaded). */
	variants(id: string): number {
		return this.#sprites.get(id)?.length ?? 0;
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
		const format = backend.format();
		// the sprite is fetched alongside its manifest, by the name packs are built with (`render.ts`)
		const guess = `${pack}.${format}`;
		const [m, early] = await Promise.all([
			source.json(packUrl(pack, 'manifest.json')) as Promise<Manifest>,
			source.bytes(packUrl(pack, guess)).catch(() => null)
		]);
		const file = m.files[format];
		const bytes = file === guess && early ? early : await source.bytes(packUrl(pack, file));
		const buffer = await backend.decode(bytes);
		const ids = Object.keys(m.sprites).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
		for (const id of ids) {
			const list = this.#sprites.get(baseId(id)) ?? [];
			list.push({ buffer, sprite: m.sprites[id] });
			this.#sprites.set(baseId(id), list);
		}
		return { buffer, sprites: m.sprites };
	}

	/** Call from a user gesture. */
	unlock(): Promise<void> {
		return this.#o.backend.resume();
	}

	/** Plays a cue if sound is on and its pack is loaded; returns whether it started. */
	play(cue: Cue): boolean {
		const { enabled, volume, mix, minGap = 0.04, maxVoices = 12, jitter = 0.03, backend } = this.#o;
		const now = (this.#o.now ?? (() => performance.now() / 1000))();
		const vol = volume() * (mix ? mix(cue.bus ?? busOf(cue.id)) : 1);
		if (!enabled() || vol <= 0) return false;
		const list = this.#sprites.get(cue.id);
		if (!list?.length) return false;
		const delay = cue.delay ?? 0;
		// the gap is measured from when a sound starts, so a cue queued for later counts then
		const startsAt = now + delay;
		const last = this.#last.get(cue.id);
		if (last !== undefined && Math.abs(startsAt - last) < (cue.gap ?? minGap)) return false;
		this.#ringing = this.#ringing.filter((end) => end > now);
		if (this.#ringing.length >= maxVoices) return false;
		const entry = list[this.#pick(cue.id, list.length)];
		const rate = cue.rate ?? 1 + (this.#random() * 2 - 1) * jitter;
		this.#last.set(cue.id, startsAt);
		this.#ringing.push(now + delay + entry.sprite.dur / rate);
		backend.play(entry.buffer, entry.sprite, {
			gain: Math.min(1, Math.max(0, (cue.gain ?? 1) * vol)),
			pan: Math.min(1, Math.max(-1, cue.pan ?? 0)),
			rate,
			delay
		});
		return true;
	}

	/** A variant other than the last one played (any of them the first time). */
	#pick(id: string, n: number): number {
		if (n === 1) return 0;
		const prev = this.#lastVariant.get(id);
		let i = Math.floor(this.#random() * (prev === undefined ? n : n - 1));
		if (prev !== undefined && i >= prev) i++;
		this.#lastVariant.set(id, i);
		return i;
	}

	/** Plays several cues from one burst. */
	playAll(cues: readonly Cue[]) {
		for (const c of cues) this.play(c);
	}
}
