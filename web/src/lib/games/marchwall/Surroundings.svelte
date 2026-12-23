<!--
	The countryside nobody has mapped yet, running to every edge and moving with the board: the
	tiles' own grass, a little duller, repeated at the tiles' scale (it wraps without a seam). It
	is a CSS background on a wide area in board units that moves by the camera's transform, like
	the tiles: panning, zooming and gliding only move what is already painted. The area is the view
	rounded out to big steps, so it is resized (and repainted) only when the view leaves it.
-->
<script lang="ts">
	import type { Rect } from './camera.js';
	import { landHref } from './px.js';
	import { useArt } from '#lib/skins/art.js';

	interface Props {
		/** The board in view, in board units. */
		view: Rect;
		/** The camera as a CSS transform from board units to the screen. */
		transform: string;
		glide: boolean;
		/** The camera is moving: keep the layer composited until it settles. */
		moving: boolean;
	}
	let { view, transform, glide, moving }: Props = $props();
	/** Board units one copy covers: the composer's `LAND_SPAN`, so its grass matches the tiles'. */
	const SIZE = 800;
	/** The steps the area is rounded out to: a multiple of `SIZE`, so the grass never shifts. */
	const STEP = 4000;
	const art = useArt('marchwall');
	const area = $derived.by(() => {
		const x = Math.floor(view.x / STEP) * STEP - STEP;
		const y = Math.floor(view.y / STEP) * STEP - STEP;
		const w = Math.ceil((view.x + view.w) / STEP) * STEP + STEP - x;
		const h = Math.ceil((view.y + view.h) / STEP) * STEP + STEP - y;
		return { x, y, w, h };
	});
</script>

<div class="camera" class:glide class:moving style:transform aria-hidden="true">
	<div
		class="land"
		style:left="{area.x}px"
		style:top="{area.y}px"
		style:width="{area.w}px"
		style:height="{area.h}px"
		style:background-image="url('{landHref(art())}')"
		style:background-size="{SIZE}px"
	></div>
</div>

<style>
	.camera {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: 0 0;
		pointer-events: none;
	}
	.moving {
		will-change: transform;
	}
	.glide {
		transition: transform 0.45s ease;
	}
	.land {
		position: absolute;
	}
	@media (prefers-reduced-motion: reduce) {
		.glide {
			transition: none;
		}
	}
</style>
