/**
 * The map's camera in motion. The map grows all game, so it pans and zooms on every screen; until
 * you move it, it keeps the whole map and the room round it in view. It moves by itself only to
 * show what would otherwise be missed: a tile laid out of sight, a feature being scored or asked
 * about, and, on a map too small to tap a spot on, the tile you are laying (then back).
 */
import { untrack } from 'svelte';
import type { Placed } from '#lib/engine/marchwall.js';
import {
	around,
	cellsRect,
	closeOn,
	fit,
	inView,
	keepOn,
	pan,
	zoomAt,
	ZOOM_COUNT,
	ZOOM_SPOTS,
	ZOOM_WHOLE,
	type Box,
	type Camera
} from './camera.js';

type Cell = { x: number; y: number };

export interface CameraSource {
	box: () => Box;
	board: () => Placed[];
	/** Spaces the drawn tile may take, when it is yours to place. */
	spaces: () => Cell[];
	/** The tile you are laying, if you are. */
	close: () => Cell | null;
	/** Tiles to have in view now (a feature being scored). */
	focus: () => Cell[] | null;
	/** Tiles the final count is about: the whole map shows, or only these where it would be tiny. */
	count: () => Cell[] | null;
	/** The map is finished: no room is kept round it for more. */
	over: () => boolean;
}

export function useCamera(o: CameraSource) {
	let cam = $state.raw<Camera>({ x: 50, y: 50, z: 0.8 });
	let glide = $state(false);
	let started = false;
	let tiles = 0;
	/** The player has moved the map since it last showed everything. */
	let own = false;
	/** Where it was before it came close to your tile. */
	let before: Camera | null = null;

	const move = (next: Camera, smooth: boolean) => {
		glide = smooth && started;
		cam = next;
	};
	const everything = () =>
		fit(cellsRect(o.over() ? o.board() : o.board().flatMap(around)), o.box());

	$effect(() => {
		const box = o.box();
		const board = o.board();
		void o.over();
		if (!box.w || !box.h || !board.length) return;
		untrack(() => {
			if (!started || (!own && !before)) {
				move(everything(), true);
				started = true;
			} else if (board.length > tiles && !before) {
				const last = board[board.length - 1];
				if (!inView(cam, box, last))
					move({ ...cam, x: last.x * 100 + 50, y: last.y * 100 + 50 }, true);
			}
			tiles = board.length;
		});
	});

	const close = $derived(o.close());
	$effect(() => {
		const target = close;
		untrack(() => {
			if (!o.box().w) return;
			if (target) {
				if (cam.z >= ZOOM_SPOTS && inView(cam, o.box(), target)) return;
				before ??= cam;
				move(closeOn(target, o.box(), cam), true);
			} else if (before) {
				move(own ? before : everything(), true);
				before = null;
			}
		});
	});

	const focus = $derived(o.focus());
	let looking = false;
	$effect(() => {
		const cells = focus;
		untrack(() => {
			const box = o.box();
			if (!box.w || !started) return;
			if (cells?.length) {
				if (cells.every((c) => inView(cam, box, c))) return;
				looking = true;
				move(fit(cellsRect(cells.flatMap(around)), box, cam.z), true);
			} else if (looking) {
				looking = false;
				if (!own) move(everything(), true);
			}
		});
	});

	const counted = $derived(o.count());
	let counting = false;
	$effect(() => {
		const cells = counted;
		untrack(() => {
			const box = o.box();
			if (!box.w || !started) return;
			// it starts from the whole map; moved by hand since, it stays where it was put
			if (cells && !counting) own = false;
			const ended = counting && !cells;
			counting = !!cells;
			if (own || !(cells || ended)) return;
			const whole = everything();
			const near = cells?.length && whole.z < ZOOM_WHOLE;
			const at = near && fit(cellsRect(cells), box, ZOOM_COUNT);
			move(at ? keepOn(at, cellsRect(o.board()), box) : whole, true);
		});
	});

	// your turn with every space out of sight: show the map
	const choosing = $derived(o.spaces().length > 0);
	$effect(() => {
		if (!choosing) return;
		untrack(() => {
			if (started && !o.spaces().some((s) => inView(cam, o.box(), s))) move(everything(), true);
		});
	});

	return {
		get now() {
			return cam;
		},
		get glide() {
			return glide;
		},
		pan: (dx: number, dy: number) => {
			own = true;
			move(pan(cam, dx, dy), false);
		},
		zoom: (sx: number, sy: number, factor: number, smooth = false) => {
			own = true;
			move(zoomAt(cam, o.box(), sx, sy, factor), smooth);
		},
		all: () => {
			own = false;
			before = null;
			move(everything(), true);
		}
	};
}
