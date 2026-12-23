<!--
	Where you can act, round an HTML element: the shared marching dashed edge (`act-mark`,
	docs/ui-standard.md). `still`: something you may do rather than must, so it holds still and thin.
	Put it inside a `position: relative` element; it takes no room and no
	taps, so marking moves nothing.
-->
<script lang="ts">
	let {
		radius = 10,
		inset = 2,
		still = false,
		long = false
	}: {
		radius?: number;
		inset?: number;
		still?: boolean;
		/** Round a wide row: more dashes. */ long?: boolean;
	} = $props();
</script>

<svg class="act-edge" class:still aria-hidden="true" style:--inset="{inset}px">
	<rect class="act-mark" pathLength={long ? 200 : 100} rx={radius} ry={radius} />
</svg>

<style>
	.act-edge {
		position: absolute;
		inset: calc(var(--inset) * -1);
		width: calc(100% + var(--inset) * 2);
		height: calc(100% + var(--inset) * 2);
		overflow: visible;
		pointer-events: none;
		z-index: 1;
	}
	rect {
		x: 1.25px;
		y: 1.25px;
		width: calc(100% - 2.5px);
		height: calc(100% - 2.5px);
		--act-w: 2.5px;
	}
	.still rect {
		--act-w: 1.75px;
		animation: none;
		stroke-dasharray: none;
	}
</style>
