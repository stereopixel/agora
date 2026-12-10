<!--
	The countryside nobody has mapped yet, running to every edge and moving with the board: the
	painted `countryside` tile repeated (it wraps without a seam), at the board's art scale.
-->
<script lang="ts">
	import { boardPx } from '../pixel.js';
	import type { Rect } from './camera.js';
	import { ART, UNIT } from './px.js';

	interface Props {
		/** The part of the board in view, in board units. */
		view: Rect;
	}
	let { view }: Props = $props();
	const id = $props.id();
	const board = boardPx();
	const s = ART.get('countryside');
	const size = (s?.w ?? 256) * UNIT;
</script>

<defs>
	<pattern id="land-{id}" width={size} height={size} patternUnits="userSpaceOnUse">
		<image
			href={ART.href('countryside')}
			width={size}
			height={size}
			class={board?.().crisp === false ? '' : 'pixelated'}
		/>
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
