<!--
	A follower standing on the board at (x, y), in its seat's colour: the render, or a disc until
	it has loaded. A herder lies in its field.
-->
<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Sprite from '../Sprite.svelte';
	import { ART } from './art.js';

	interface Props {
		seat: number;
		x: number;
		y: number;
		lying?: boolean;
		opacity?: number;
		scale?: number;
	}
	let { seat, x, y, lying = false, opacity = 1, scale = 1 }: Props = $props();
	const id = $derived(lying ? 'herder' : 'follower');
	const art = $derived(ART.get(id));
	const colour = $derived(`var(--seat-${seat})`);
</script>

<g {opacity} pointer-events="none" class="piece">
	<ellipse cx={x} cy={y + 3} rx={11 * scale} ry={5 * scale} fill="var(--mw-edge)" opacity="0.4" />
	{#if art}
		<Sprite src={ART.src(id)} {art} {x} {y} tint={colour} scale={118 * scale} />
	{:else if lying}
		<ellipse cx={x} cy={y} rx={11 * scale} ry={6 * scale} fill={colour} />
	{:else}
		<circle
			cx={x}
			cy={y - 4}
			r={8 * scale}
			fill={colour}
			stroke="var(--surface)"
			stroke-width="2"
		/>
	{/if}
	{#if prefs.seatShapes}
		<g transform="translate({x - 5} {y + 3})" style="color: var(--surface)">
			<SeatMark {seat} size={10} />
		</g>
	{/if}
</g>

<style>
	/* a light halo round the piece, so it reads on any tile (the render carries a dark outline) */
	.piece {
		filter: drop-shadow(0 0 1px var(--mw-legal)) drop-shadow(0 0 2px var(--mw-legal));
	}
</style>
