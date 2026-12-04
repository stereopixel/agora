<!--
	What dresses an open plaza (`scenery.ts`): market stalls round a well on the left, a fountain
	with benches, lamps and flower beds on the right, trees at the corners. Drawn inside the board's
	SVG on the plaza's own rectangle: a little paving first, then the pieces back to front.
	Decoration only: no targets.
-->
<script lang="ts">
	import Piece from './Piece.svelte';
	import { plazaPieces } from './scenery.js';

	interface Props {
		/** Which open square, left to right. */
		index: number;
		x: number;
		y: number;
		w: number;
		h: number;
	}
	let { index, x, y, w, h }: Props = $props();
	const pieces = $derived([...plazaPieces(index)].sort((a, b) => a.y - b.y));
	const market = $derived(index % 2 === 0);
	const unit = $derived(Math.min(w, h) / 4.1);
</script>

<g aria-hidden="true" pointer-events="none">
	<!-- paving: a cobbled ring round the well, paths and a ring round the fountain -->
	{#if market}
		<circle
			cx={x + 0.5 * w}
			cy={y + 0.49 * h}
			r={0.95 * unit}
			fill="var(--qs-stone)"
			opacity="0.55"
		/>
		<circle
			cx={x + 0.5 * w}
			cy={y + 0.49 * h}
			r={0.95 * unit}
			fill="none"
			stroke="var(--qs-stone-2)"
			stroke-width="0.03"
			stroke-dasharray="0.09 0.07"
		/>
	{:else}
		<rect
			x={x + 0.42 * w}
			y={y + 0.02 * h}
			width={0.16 * w}
			height={0.96 * h}
			fill="var(--qs-stone)"
			opacity="0.55"
		/>
		<rect
			x={x + 0.02 * w}
			y={y + 0.42 * h}
			width={0.96 * w}
			height={0.16 * h}
			fill="var(--qs-stone)"
			opacity="0.55"
		/>
		<circle
			cx={x + 0.5 * w}
			cy={y + 0.5 * h}
			r={1.25 * unit}
			fill="var(--qs-stone)"
			opacity="0.7"
		/>
		<circle
			cx={x + 0.5 * w}
			cy={y + 0.5 * h}
			r={1.25 * unit}
			fill="none"
			stroke="var(--qs-stone-2)"
			stroke-width="0.03"
			stroke-dasharray="0.09 0.07"
		/>
	{/if}
	{#each pieces as p, i (i)}
		<Piece kind={p.kind} x={x + p.x * w} y={y + p.y * h} scale={p.scale} rotate={p.rotate} />
	{/each}
</g>
