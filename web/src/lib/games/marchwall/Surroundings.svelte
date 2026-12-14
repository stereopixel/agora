<!--
	The countryside nobody has mapped yet, running to every edge and moving with the board: the
	tiles' own grass, a little duller, repeated at the tiles' scale (it wraps without a seam).
-->
<script lang="ts">
	import type { Rect } from './camera.js';

	interface Props {
		/** The part of the board in view, in board units. */
		view: Rect;
	}
	let { view }: Props = $props();
	const id = $props.id();
	/** Board units one copy covers: the composer's `GRASS_SPAN`, so it matches the tiles. */
	const size = 80;
</script>

<defs>
	<pattern id="land-{id}" width={size} height={size} patternUnits="userSpaceOnUse">
		<image href="/art/marchwall/countryside.webp" width={size} height={size} />
	</pattern>
</defs>

<rect
	x={view.x}
	y={view.y}
	width={view.w}
	height={view.h}
	fill="url(#land-{id})"
	aria-hidden="true"
	pointer-events="none"
/>
