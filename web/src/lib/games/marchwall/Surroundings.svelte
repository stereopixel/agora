<!--
	The countryside nobody has mapped yet, running to every edge and moving with the board: the
	composable SVG `countryside` tile repeated (it wraps without a seam).
-->
<script lang="ts">
	import type { Rect } from './camera.js';

	interface Props {
		/** The part of the board in view, in board units. */
		view: Rect;
	}
	let { view }: Props = $props();
	const id = $props.id();
	const size = 200;
</script>

<defs>
	<pattern id="land-{id}" width={size} height={size} patternUnits="userSpaceOnUse">
		<image href="/art/marchwall/svg/countryside.webp" width={size} height={size} />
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
