/**
 * Plays effects over a table: one canvas (`FxLayer`), effects placed on what they land on
 * (a CSS selector's centre), scaled whole pixels, stepped by pixelfx at 120 Hz. Decoration only:
 * under reduced motion, in a hidden tab, or when beats are hurrying, nothing plays (docs/fx.md).
 */
import { MediaQuery } from 'svelte/reactivity';
import { sfx } from '../audio/browser.svelte.js';
import type { Cue } from '../audio/cue.js';
import {
	clearFrame,
	composite,
	createFrame,
	createFx,
	type Frame,
	type Fx
} from './vendor/pixelfx/core/index.js';
import { FX, fxScale, fxSmooth, lifeOf, type Anchor, type FxCall } from './fx.js';
import { loadFx } from './load.js';
import { seatRamp } from './palettes.js';

/** At most this many at once; a new one past it ends the oldest. */
const MAX_LIVE = 6;

interface Live {
	fx: Fx;
	frame: Frame;
	img: ImageData;
	off: HTMLCanvasElement;
	offCtx: CanvasRenderingContext2D;
	/** Map/DOM anchor: re-measured every frame so pan, zoom, and camera glides keep it pinned. */
	at: Anchor;
	/** Cached anchor element for selector anchors (re-queried if detached, e.g. ZoomPane toggle). */
	el: Element | null;
	/** Explicit px override from the call, if any; otherwise measured live from `data-fx-art`. */
	px?: number;
	/** Effect zoom multiplier (`FX[id].zoom ?? 1`). */
	zoom: number;
	/** Its origin in the frame (mirrored when flipped). */
	ox: number;
	/** Its nudge, in its own pixels (mirrored when flipped). */
	nx: number;
	ny: number;
	life: number;
	age: number;
}

/** Measures an element's live screen centre and art-pixel scale, or null if hidden/off-screen. */
function measure(el: Element, px?: number): { x: number; y: number; px: number } | null {
	const r = el.getBoundingClientRect();
	if (
		!r.width ||
		!r.height ||
		r.bottom < 0 ||
		r.top > innerHeight ||
		r.right < 0 ||
		r.left > innerWidth
	)
		return null;
	// an anchor can say how wide it is in art pixels, so the effect matches the art around it,
	// shrinking with a zoomed-out board (`fxScale` keeps it whole pixels until it is under one)
	const art = Number(el.getAttribute('data-fx-art'));
	return {
		x: r.left + r.width / 2,
		y: r.top + r.height / 2,
		px: px ?? (art ? r.width / art : 2)
	};
}

/** Where an anchor is on screen right now, and how many CSS pixels an art pixel is there. */
export function locate(
	at: Anchor,
	px?: number
): { x: number; y: number; px: number; el?: Element } | null {
	if (typeof at !== 'string') return { ...at, px: px ?? 2 };
	for (const el of document.querySelectorAll(at)) {
		const m = measure(el, px);
		if (m) return { ...m, el };
	}
	return null;
}

/** Resolves a live effect's current screen position & scale from its map/DOM anchor. */
function resolveLive(l: Live): { x: number; y: number; px: number } | null {
	if (typeof l.at !== 'string') return { ...l.at, px: l.px ?? 2 };
	if (l.el?.isConnected) return measure(l.el, l.px);
	l.el = null;
	const found = locate(l.at, l.px);
	if (!found) return null;
	l.el = found.el ?? null;
	return found;
}

export class FxPlayer {
	#live: Live[] = [];
	#canvas: HTMLCanvasElement | null = null;
	#ctx: CanvasRenderingContext2D | null = null;
	#raf = 0;
	#last = 0;
	#timers = new Set<ReturnType<typeof setTimeout>>();
	readonly #still = new MediaQuery('(prefers-reduced-motion: reduce)');
	/** How loud and where a seat's effect sounds (yours full and centred, others quieter, panned). */
	readonly #voice: (seat: number | null) => Pick<Cue, 'gain' | 'pan'>;

	constructor(voice: (seat: number | null) => Pick<Cue, 'gain' | 'pan'> = () => ({})) {
		this.#voice = voice;
		// the effects' sounds (docs/audio.md), fetched with the table
		if (typeof window !== 'undefined') void sfx().load('fx');
	}

	/** The layer's canvas; null when it goes away. */
	attach(canvas: HTMLCanvasElement | null) {
		this.#canvas = canvas;
		this.#ctx = canvas?.getContext('2d') ?? null;
		if (!canvas) this.clear();
	}

	/** Whether effects play at all here (not under reduced motion, not in a hidden tab). */
	get on(): boolean {
		return !this.#still.current && typeof document !== 'undefined' && !document.hidden;
	}

	/**
	 * Plays each call after its delay; says whether they play (if not, the game sounds the moment
	 * its own way: the effects carry their sounds).
	 */
	playAll(calls: FxCall[], seed: number): boolean {
		if (!this.on || !calls.length) return false;
		calls.forEach((c, i) => {
			const go = () => void this.play(c, seed + i);
			if (!c.delay) return go();
			const t = setTimeout(() => {
				this.#timers.delete(t);
				go();
			}, c.delay);
			this.#timers.add(t);
		});
		return true;
	}

	/** Frames an effect waits for its anchor to be drawn (one the same beat puts on the board). */
	static readonly WAIT = 3;

	async play(call: FxCall, seed: number, waited = 0) {
		if (!this.on || !this.#ctx) return;
		const def = FX[call.id];
		const voice = this.#voice(call.seat ?? null);
		const sound = () =>
			!call.quiet &&
			sfx().playAll(
				(def.sound ?? []).map((s) => ({
					id: s.id,
					delay: s.at,
					pan: voice.pan,
					gain: (s.gain ?? 1) * (voice.gain ?? 1)
				}))
			);
		const where = locate(call.at, call.px);
		// If a selector anchor exists in the DOM but is currently off-screen (e.g. camera is gliding
		// toward a newly placed tile), keep it alive so it appears as the camera brings it into view.
		const el = where?.el ?? (typeof call.at === 'string' ? document.querySelector(call.at) : null);
		if (!where && !el) {
			if (waited < FxPlayer.WAIT && typeof call.at === 'string')
				return void requestAnimationFrame(() => void this.play(call, seed, waited + 1));
			return void sound();
		}
		const mod = await loadFx(call.id);
		if (!this.#ctx) return;
		const [w, h] = mod.meta.size;
		const [ox, oy] = mod.meta.origin;
		const tint = def.tint && call.seat != null ? { [def.tint]: seatRamp(call.seat) } : {};
		const fx = createFx(mod, {
			...def.opts,
			...tint,
			...call.opts,
			// mirrored about its origin: a flipped effect's origin sits as far from the right edge
			x: call.flip ? w - ox : ox,
			y: oy,
			flip: !!call.flip,
			seed
		});
		sound();
		const off = document.createElement('canvas');
		off.width = w;
		off.height = h;
		this.#live.push({
			fx,
			frame: createFrame(w, h),
			img: new ImageData(w, h),
			off,
			offCtx: off.getContext('2d')!,
			at: call.at,
			el,
			px: call.px,
			zoom: def.zoom ?? 1,
			ox: call.flip ? w - ox : ox,
			nx: (def.nudge?.[0] ?? 0) * (call.flip ? -1 : 1),
			ny: def.nudge?.[1] ?? 0,
			life: lifeOf(call.id, mod),
			age: 0
		});
		while (this.#live.length > MAX_LIVE) this.#live.shift();
		this.#start();
	}

	/** Ends everything at once. */
	clear() {
		for (const t of this.#timers) clearTimeout(t);
		this.#timers.clear();
		this.#live = [];
		cancelAnimationFrame(this.#raf);
		this.#raf = 0;
		this.#paint();
	}

	#start() {
		if (this.#raf) return;
		this.#last = performance.now();
		this.#raf = requestAnimationFrame(this.#tick);
	}

	#tick = (now: number) => {
		// a long pause (a hidden tab) doesn't fast-forward: it just carries on
		const dt = Math.min(0.05, (now - this.#last) / 1000);
		this.#last = now;
		for (const l of this.#live) {
			l.fx.update(dt);
			l.age += dt * 1000;
			if (l.age >= l.life) l.fx.stop();
		}
		this.#live = this.#live.filter((l) => !l.fx.done());
		this.#paint();
		this.#raf = this.#live.length ? requestAnimationFrame(this.#tick) : 0;
	};

	#paint() {
		const c = this.#canvas;
		const ctx = this.#ctx;
		if (!c || !ctx) return;
		// idle: give the full-screen backing store back (megabytes at high resolutions)
		if (!this.#live.length) {
			if (c.width) [c.width, c.height] = [0, 0];
			return;
		}
		const dpr = devicePixelRatio || 1;
		// the canvas is the whole window, or a table's stage (`FxLayer contained`): anchors are
		// measured on the screen, so draw them from the canvas's own corner
		const box = c.getBoundingClientRect();
		const [W, H] = [Math.round(box.width * dpr), Math.round(box.height * dpr)];
		if (c.width !== W || c.height !== H) [c.width, c.height] = [W, H];
		else ctx.clearRect(0, 0, W, H);
		ctx.imageSmoothingEnabled = false;
		for (const l of this.#live) {
			const where = resolveLive(l);
			if (!where) continue;
			const [, oy] = l.fx.meta.origin;
			const ox = l.ox;
			clearFrame(l.frame);
			l.fx.draw(l.frame);
			composite(l.frame, l.img.data, null);
			l.offCtx.putImageData(l.img, 0, 0);
			const s = fxScale(where.px * l.zoom, dpr);
			ctx.imageSmoothingEnabled = fxSmooth(s);
			ctx.drawImage(
				l.off,
				Math.round((where.x - box.left) * dpr + (l.nx - ox) * s),
				Math.round((where.y - box.top) * dpr + (l.ny - oy) * s),
				l.frame.w * s,
				l.frame.h * s
			);
		}
	}
}
