<!--
	Continuous map-space pan & zoom wrapper for boards rendered in an SVG `viewBox`.
	- Touch: two-finger pinch to zoom, one-finger drag to pan when zoomed in.
	- Mouse / trackpad: scroll-wheel or pinch to zoom around the cursor, drag to pan when zoomed in.
	- Controls: compact floating +, -, and Fit buttons clear of stage overlays.
	- Resize / rotate: clamps or resets cleanly so the board is never stuck off-screen.
	- Taps: normal clicks pass straight through to SVG elements until drag exceeds `SLOP` (8px),
	  preserving keyboard focus, screen readers, tooltips, and `snap()` hit-testing.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { View } from '#lib/games/fit.js';
	import Icon from '../Icon.svelte';
	import type { StageRoom } from './Stage.svelte';
	import {
		IDENTITY,
		MAX_SCALE,
		MIN_SCALE,
		applyCamera,
		clampPan,
		panBy,
		zoomAtPoint,
		type PanBounds,
		type PanZoomState
	} from './pan-zoom.js';

	interface Props {
		/** The stage's room in CSS pixels. */
		room: StageRoom;
		/** Renders the board; pass `transform` into its `viewBox` calculation. */
		children: Snippet<[StageRoom, (base: View) => View]>;
		/** What it zooms into, for button labels ("the town", "the woods"). */
		of?: string;
		/** Optional map-space bounds to keep panning inside the painted canvas. */
		bounds?: PanBounds;
		/** Optional initial camera (e.g. width-fitted vertical scroll on portrait phones). */
		initial?: (base: View, room: StageRoom) => PanZoomState;
		/** Changing this key re-seeds the camera from `initial` (e.g. layout mode switch). */
		resetKey?: string | number | boolean;
	}
	let { room, children, of = 'the board', bounds, initial, resetKey }: Props = $props();

	let cam = $state.raw<PanZoomState>(IDENTITY);
	/** Most recent fitted base view reported by the board, used for pointer-anchored zoom & pan. */
	let lastBase: View = { x: 0, y: 0, w: 1, h: 1 };
	let lastSize = { w: 0, h: 0 };
	let lastKey: string | number | boolean | undefined = undefined;
	let seeded = false;

	const zoomed = $derived(cam.scale > MIN_SCALE + 1e-2);

	function transform(base: View): View {
		lastBase = base;
		return applyCamera(base, cam);
	}

	function seedCamera(): PanZoomState {
		return initial ? clampPan(lastBase, initial(lastBase, room), bounds) : IDENTITY;
	}

	// Seed on first real measurement, on layout mode switches, and on major resize / orientation flip.
	$effect(() => {
		const { w, h } = room;
		const key = resetKey;
		if (!w || !h) return;
		untrack(() => {
			if (!seeded || key !== lastKey) {
				seeded = true;
				lastKey = key;
				lastSize = { w, h };
				cam = seedCamera();
				return;
			}
			if (w === lastSize.w && h === lastSize.h) return;
			const flipped = w > h !== lastSize.w > lastSize.h;
			const bigChange =
				Math.abs(w - lastSize.w) / lastSize.w > 0.25 ||
				Math.abs(h - lastSize.h) / lastSize.h > 0.25;
			if (flipped || bigChange) cam = seedCamera();
			else if (cam.scale > MIN_SCALE) cam = clampPan(lastBase, cam, bounds);
			lastSize = { w, h };
		});
	});

	function stepZoom(factor: number) {
		cam = zoomAtPoint(lastBase, cam, room, room.w / 2, room.h / 2, factor, bounds);
	}
	function reset() {
		cam = IDENTITY;
	}

	/** Pointer/pinch/wheel gestures without breaking native SVG clicks or keyboard focus. */
	const SLOP = 8;
	function attachGestures(node: HTMLElement) {
		const down = new Map<number, { x: number; y: number }>();
		let dragging = false;
		let suppressClick = false;
		let startX = 0;
		let startY = 0;

		const at = (e: { clientX: number; clientY: number }) => {
			const r = node.getBoundingClientRect();
			return { x: e.clientX - r.left, y: e.clientY - r.top };
		};

		const onPointerDown = (e: PointerEvent) => {
			// Ignore clicks on the floating zoom controls themselves.
			if ((e.target as Element | null)?.closest('.pz-controls')) return;
			if (e.pointerType === 'mouse' && e.button !== 0) return;
			const p = at(e);
			if (!down.size) {
				dragging = false;
				startX = p.x;
				startY = p.y;
			} else {
				// Second finger down: entering pinch-zoom immediately.
				dragging = true;
				suppressClick = true;
			}
			down.set(e.pointerId, p);
		};

		const onPointerMove = (e: PointerEvent) => {
			const was = down.get(e.pointerId);
			if (!was) return;
			const now = at(e);
			if (down.size === 1) {
				if (!dragging) {
					if (cam.scale <= MIN_SCALE + 1e-2) return;
					if (Math.hypot(now.x - startX, now.y - startY) < SLOP) return;
					dragging = true;
					suppressClick = true;
					node.setPointerCapture?.(e.pointerId);
				}
				cam = panBy(lastBase, cam, room, now.x - was.x, now.y - was.y, bounds);
			} else {
				const otherEntry = [...down].find(([id]) => id !== e.pointerId);
				if (otherEntry) {
					const other = otherEntry[1];
					const before = Math.hypot(was.x - other.x, was.y - other.y);
					const after = Math.hypot(now.x - other.x, now.y - other.y);
					const midX = (now.x + other.x) / 2;
					const midY = (now.y + other.y) / 2;
					cam = panBy(lastBase, cam, room, (now.x - was.x) / 2, (now.y - was.y) / 2, bounds);
					if (before > 4 && after > 4) {
						cam = zoomAtPoint(lastBase, cam, room, midX, midY, after / before, bounds);
					}
				}
			}
			down.set(e.pointerId, now);
		};

		const onPointerUp = (e: PointerEvent) => {
			if (!down.delete(e.pointerId)) return;
			if (!down.size) {
				if (dragging) {
					// Clear suppressClick after the synthetic click event (if any) has been swallowed.
					setTimeout(() => {
						suppressClick = false;
					}, 0);
				}
				dragging = false;
			}
		};

		const onClickCapture = (e: MouseEvent) => {
			if (!suppressClick) return;
			suppressClick = false;
			e.stopPropagation();
			e.preventDefault();
		};

		const onWheel = (e: WheelEvent) => {
			if ((e.target as Element | null)?.closest('.pz-controls')) return;
			e.preventDefault();
			const p = at(e);
			// Trackpad pinch sets ctrlKey with smaller deltas; normal wheel uses larger deltas.
			const rate = e.ctrlKey ? 0.008 : 0.0018;
			const factor = Math.exp(-e.deltaY * rate);
			cam = zoomAtPoint(lastBase, cam, room, p.x, p.y, factor, bounds);
		};

		node.addEventListener('pointerdown', onPointerDown);
		node.addEventListener('pointermove', onPointerMove);
		node.addEventListener('pointerup', onPointerUp);
		node.addEventListener('pointercancel', onPointerUp);
		node.addEventListener('click', onClickCapture, true);
		node.addEventListener('wheel', onWheel, { passive: false });
		return () => {
			node.removeEventListener('pointerdown', onPointerDown);
			node.removeEventListener('pointermove', onPointerMove);
			node.removeEventListener('pointerup', onPointerUp);
			node.removeEventListener('pointercancel', onPointerUp);
			node.removeEventListener('click', onClickCapture, true);
			node.removeEventListener('wheel', onWheel);
		};
	}
</script>

<div class="pz-root" class:zoomed {@attach attachGestures}>
	{@render children(room, transform)}
	<div
		class="pz-controls"
		style:bottom="{room.bottom + 8}px"
		role="group"
		aria-label="Zoom controls"
	>
		{#if zoomed}
			<button
				type="button"
				class="pz-btn pz-fit"
				aria-label="Reset zoom on {of}"
				title="Fit whole board"
				onclick={reset}
			>
				Fit
			</button>
		{/if}
		<button
			type="button"
			class="pz-btn"
			disabled={!zoomed}
			aria-label="Zoom out of {of}"
			title="Zoom out"
			onclick={() => stepZoom(1 / 1.45)}
		>
			<Icon name="minus" size={18} />
		</button>
		<button
			type="button"
			class="pz-btn"
			disabled={cam.scale >= MAX_SCALE - 1e-2}
			aria-label="Zoom in on {of}"
			title="Zoom in"
			onclick={() => stepZoom(1.45)}
		>
			<Icon name="plus" size={18} />
		</button>
	</div>
</div>

<style>
	.pz-root {
		position: relative;
		width: 100%;
		height: 100%;
		touch-action: none;
		overflow: hidden;
	}
	.pz-root.zoomed {
		cursor: grab;
	}
	.pz-root.zoomed:active {
		cursor: grabbing;
	}
	.pz-controls {
		position: absolute;
		right: 8px;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.pz-btn {
		display: grid;
		min-width: 36px;
		height: 36px;
		place-items: center;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: color-mix(in srgb, var(--surface) 92%, transparent);
		color: var(--ink);
		box-shadow: var(--shadow-float);
		cursor: pointer;
	}
	.pz-btn:hover:not(:disabled) {
		background: var(--surface-2);
	}
	/* on a themed table the buttons are plates too */
	:global(.plate-ink) .pz-btn {
		border-color: var(--plate-frame);
		background: var(--plate-fill);
		color: var(--on-plate);
		box-shadow: var(--plate-shadow);
		backdrop-filter: blur(var(--plate-blur));
	}
	:global(.plate-ink) .pz-btn:hover:not(:disabled) {
		background: var(--plate-2);
	}
	.pz-btn:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.pz-fit {
		padding-inline: 0.65rem;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
	@media (pointer: coarse) {
		.pz-btn {
			min-width: 40px;
			height: 40px;
		}
	}
</style>
