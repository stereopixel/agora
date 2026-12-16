/**
 * The effects every table can play: one id each, what it is drawn with, and how it is placed.
 * Pure: loading and drawing live in `fx.svelte.ts` and `FxLayer.svelte`. The rules for using them
 * (when, how big, which colours, reduced motion) are in docs/fx.md.
 */
import type { FxSound } from '../audio/ids.js';
import type { FxModule } from './vendor/pixelfx/core/index.js';
import { MATERIALS } from './palettes.js';

export type FxId =
	| 'claw'
	| 'flurry'
	| 'spark'
	| 'thud'
	| 'landing'
	| 'settle'
	| 'poof'
	| 'burst'
	| 'beam'
	| 'chest'
	| 'blast'
	| 'dice';

export interface FxDef {
	/** The module, by path under `vendor/pixelfx/fx/` or `effects/`. */
	src: string;
	/** What it is for, in a word or two (docs/fx.md lists them). */
	use: string;
	/** Cut short after this many ms (loops, and long one-shots); else it runs its own length. */
	cut?: number;
	/** Options it always takes (material ramps). */
	opts?: Record<string, unknown>;
	/** Which option a seat's colour goes into, when the effect is played for a seat. */
	tint?: string;
	/** Drawn this many times bigger than the art around it (whole steps keep it crisp). */
	zoom?: number;
	/**
	 * Moves it by this many of its own pixels so what matters sits on the anchor: pixelfx puts an
	 * attack's origin at the attacker's feet, a glade wants the marks on its middle. Mirrored with it.
	 */
	nudge?: [number, number];
	/**
	 * What it sounds like: sounds from the `fx` pack, each at a time on the effect's own clock
	 * (seconds), so the sound lands on the frame it belongs to. None: the game's own cue covers it.
	 */
	sound?: { id: FxSound; at: number; gain?: number }[];
}

export const FX: Record<FxId, FxDef> = {
	claw: {
		src: 'melee/claw-swipe',
		use: 'a battle',
		zoom: 2.5,
		nudge: [-38, 31],
		// the three marks open 40 ms apart from 0; the sound has the three rakes in it
		sound: [{ id: 'fx.slash', at: 0.02 }]
	},
	flurry: {
		src: 'melee/dagger-flurry',
		use: 'an ambush',
		zoom: 2.5,
		nudge: [-36, 36],
		sound: [{ id: 'fx.flurry', at: 0 }]
	},
	spark: {
		src: 'impacts/hit-spark',
		use: 'a hit, a loss',
		zoom: 1.5,
		nudge: [-20, 24],
		sound: [{ id: 'fx.hit', at: 0, gain: 0.8 }]
	},
	thud: {
		src: 'impacts/blunt-hit',
		use: 'a building wrecked, an uprising',
		opts: { dust: '#b8a284', clod: '#5a4230' },
		sound: [{ id: 'fx.thud', at: 0 }]
	},
	landing: {
		src: 'impacts/heavy-landing',
		use: 'something built',
		opts: { palette: MATERIALS.earth, stone: '#8a6c4e' }
	},
	settle: {
		src: 'settle',
		use: 'a tile set down',
		// the dust runs along the tile's edges: give it the tile's side in art pixels (`opts.w`)
		opts: { palette: MATERIALS.earth }
	},
	poof: {
		src: 'spawn/poof',
		use: 'pieces gone',
		opts: { palette: MATERIALS.smoke },
		tint: 'stars',
		sound: [{ id: 'fx.poof', at: 0, gain: 0.8 }]
	},
	burst: {
		src: 'pickups/collect-burst',
		use: 'points scored',
		opts: { palette: MATERIALS.gold },
		// its origin is the ground under it; the ring wants to sit on the middle of the panel
		nudge: [0, 44]
	},
	beam: {
		src: 'pickups/loot-beam',
		use: 'a card crafted, a quest, dominance',
		cut: 1600,
		opts: { palette: MATERIALS.gold },
		tint: 'palette',
		sound: [{ id: 'fx.shimmer', at: 0, gain: 0.7 }]
	},
	chest: {
		src: 'pickups/chest-open',
		use: 'a ruin explored, treasure',
		cut: 2600,
		opts: { coins: MATERIALS.gold },
		// rattles from 0.1 s, the lid at 0.8 s, coins after (chest-open's own timings)
		sound: [{ id: 'fx.chest', at: 0 }]
	},
	blast: {
		src: 'explosions/small-explosion',
		use: 'a bomb',
		cut: 2200,
		opts: { size: 0.6 },
		sound: [{ id: 'fx.boom', at: 0 }]
	},
	dice: { src: 'dice', use: 'a die thrown', tint: 'palette', opts: { pip: MATERIALS.pip } }
};

/** Where an effect plays: a CSS selector for what it lands on (its centre), or a screen point. */
export type Anchor = string | { x: number; y: number };

export interface FxCall {
	id: FxId;
	at: Anchor;
	/** After the beat starts, in ms. */
	delay?: number;
	/** A seat whose colour tints it (`FX[id].tint`). */
	seat?: number | null;
	/** Mirror it: a swipe from the right. */
	flip?: boolean;
	/** Screen pixels per art pixel; the default is what the anchor says (`data-fx-px`), else 2. */
	px?: number;
	/** The effect's own options (a die's `value`). */
	opts?: Record<string, unknown>;
	/** Silent: the game sounds this moment with its own cue. */
	quiet?: boolean;
}

/** A seed from an event's place in the game, so a replay looks the same. */
export function seedOf(seq: number, i = 0): number {
	return ((seq * 2654435761 + i * 40503) >>> 0) % 100000 || 1;
}

/** The smallest an effect shrinks to, in device pixels per art pixel. */
export const FX_MIN_SCALE = 0.35;

/**
 * The scale an effect draws at: whole device pixels per art pixel, so it stays crisp. Where the art
 * around it is smaller than one device pixel per art pixel (a board zoomed far out), the effect
 * shrinks with it (drawn smoothed, `fxSmooth`) instead of swamping the tile it plays on.
 * `px` is CSS pixels per art pixel where it lands; `dpr` the screen's device pixel ratio.
 */
export function fxScale(px: number, dpr = 1): number {
	const d = px * dpr;
	return d >= 0.75 ? Math.max(1, Math.round(d)) : Math.max(FX_MIN_SCALE, d);
}

/** Whether a scale is under a whole pixel, so drawn smoothed rather than dropping pixels. */
export const fxSmooth = (scale: number) => scale < 1;

/** How long an effect stays alive, in ms: its own length, or its cut. */
export function lifeOf(id: FxId, mod: Pick<FxModule, 'meta'>): number {
	const own = mod.meta.loop ? Infinity : mod.meta.duration * 1000;
	return Math.min(own, FX[id].cut ?? Infinity);
}
