/**
 * The board's camera in motion. Until you move it, it keeps the whole board and the room round it
 * in view. Once you have, it keeps your view, and only moves by itself to show what would
 * otherwise be missed: a tile laid out of sight, and the new tile close up while you send a
 * follower (then back). The "whole board" button hands it back.
 */
import { untrack } from 'svelte';
import type { Placed } from '#lib/engine/marchwall.js';
import {
	around,
	cellsRect,
	closeOn,
	fit,
	inView,
	pan,
	zoomAt,
	type Box,
	type Camera
} from './camera.js';

export interface CameraSource {
	box: () => Box;
	board: () => Placed[];
	/** Spaces the drawn tile may take, when it is yours to place. */
	spaces: () => { x: number; y: number }[];
	/** The tile you are sending a follower to, if you are. */
	close: () => Placed | null;
}

export function useCamera(o: CameraSource) {
	let cam = $state.raw<Camera>({ x: 50, y: 50, z: 0.8 });
	let glide = $state(false);
	let started = false;
	let tiles = 0;
	/** The player has moved the board since it last showed everything. */
	let own = false;
	let before: Camera | null = null;

	const move = (next: Camera, smooth: boolean) => {
		glide = smooth && started;
		cam = next;
	};
	const everything = () => fit(cellsRect(o.board().flatMap(around)), o.box());

	$effect(() => {
		const box = o.box();
		const board = o.board();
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

	$effect(() => {
		const target = o.close();
		const box = o.box();
		if (!box.w) return;
		untrack(() => {
			if (target) {
				before ??= cam;
				move(closeOn(target, box, before), true);
			} else if (before) {
				move(own ? before : everything(), true);
				before = null;
			}
		});
	});

	// Your turn to place with every space out of sight: show the board.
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
			move(everything(), true);
		},
		last: () => {
			const p = o.board().at(-1);
			if (!p) return;
			own = true;
			move({ ...cam, x: p.x * 100 + 50, y: p.y * 100 + 50 }, true);
		}
	};
}
