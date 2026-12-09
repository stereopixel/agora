// Types for the parts of pixelfx's core we use (the core itself is plain JS, vendored unchanged).

export interface FxMeta {
	name: string;
	size: [number, number];
	origin: [number, number];
	duration: number;
	loop?: boolean;
	options?: Record<string, unknown>;
}

export interface FxModule {
	meta: FxMeta;
	create?: (o: Record<string, unknown>) => unknown;
	draw?: (...a: unknown[]) => void;
}

export interface Frame {
	w: number;
	h: number;
	ox: number;
	oy: number;
	color: Uint32Array;
	light: Uint32Array;
}

export interface Fx {
	meta: FxMeta;
	readonly t: number;
	update(dt: number): void;
	draw(frame: Frame, layer?: 'back' | 'front'): void;
	stop(): void;
	done(): boolean;
}

export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame;
export function clearFrame(f: Frame): Frame;
export function createFx(mod: FxModule, o?: Record<string, unknown>): Fx;
export function composite(
	f: Frame,
	out: Uint8ClampedArray,
	bg?: number | Uint32Array | null,
	lightK?: number
): Uint8ClampedArray;
// what our own effects (src/lib/fx/effects) draw with
/* eslint-disable @typescript-eslint/no-explicit-any */
export const Particles: any;
export const Lights: any;
export const P: any;
export const Rng: any;
export const fit: any;
export const sparkle: any;
export const clamp: (x: number, a?: number, b?: number) => number;
export const ease: Record<string, (x: number) => number>;
export const WHITE: number;
