<!--
	Tidewild's staged moves, over the board: a ship or the corsair see-through where it would go, or
	a ring round the keep a raid would hit. The pieces themselves are painted with the island
	(`PaintedTide.svelte`).
-->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import type { Geometry, Ghost } from '../Board.types.js';
	import { paint, placed } from '../paint.js';

	interface Props {
		geo: Geometry;
		ghost?: Ghost | null;
	}
	let { geo, ghost = null }: Props = $props();
	const art = useArt('emberholm');
	const MAP = $derived(geo.map);
	const mid = (s: number) => {
		const e = geo.ends(s, 0);
		return { x: (e.x1 + e.x2) / 2, y: (e.y1 + e.y2) / 2 };
	};
</script>

<g aria-hidden="true">
	{#if ghost?.piece === 'ship' && ghost.side !== undefined}
		{@const p = mid(ghost.side)}
		<image
			class="ghost"
			href={paint.piece(art(), 'ship', ghost.seat)}
			{...placed('ship', p.x, p.y + 0.11)}
		/>
	{:else if ghost?.piece === 'raid' && ghost.hex !== undefined}
		<circle cx={MAP.hexes[ghost.hex].x} cy={MAP.hexes[ghost.hex].y - 0.1} r="0.4" class="raid" />
	{:else if ghost?.piece === 'corsair' && ghost.hex !== undefined}
		{@const hex = MAP.hexes[ghost.hex]}
		<image
			class="ghost"
			href={paint.part(art(), 'corsair')}
			{...placed('corsair', hex.x, hex.y + 0.32)}
		/>
	{/if}
</g>

<style>
	.raid {
		fill: none;
		stroke: var(--eh-hot);
		stroke-width: 0.06;
		stroke-dasharray: 0.1 0.06;
		pointer-events: none;
	}
	.ghost {
		opacity: 0.55;
		pointer-events: none;
	}
</style>
