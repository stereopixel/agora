<!--
	The follower spots on the tile just placed, one for each segment: an open one shows where yours
	would stand, a held one the colour that holds it. Taps land through the board (`Board`).
-->
<script lang="ts">
	import { pieceKey, samePiece, type Piece, type Placed } from '#lib/engine/marchwall.js';
	import { boardSpot, pieceName } from './geometry.js';
	import type { Choice } from './table.logic.js';
	import Follower from './Follower.svelte';

	interface Props {
		tile: Placed;
		choices: Choice[];
		chosen: Piece | null;
		me: number;
		/** Screen pixels per board unit. */
		zoom: number;
		onpick: (piece: Piece) => void;
	}
	let { tile, choices, chosen, me, zoom, onpick }: Props = $props();
	/** A 44px target, never reaching the next spot. */
	const r = $derived(Math.min(12, 22 / zoom));
</script>

{#each choices as c (pieceKey(c.piece))}
	{@const at = boardSpot(tile, c.piece)}
	{@const picked = chosen !== null && samePiece(chosen, c.piece)}
	<g
		role="button"
		tabindex="0"
		aria-label={c.open ? `Send a ${pieceName(c.piece)} here` : `${pieceName(c.piece)}: taken`}
		aria-pressed={picked}
		class="spot"
		onclick={(e) => e.detail === 0 && onpick(c.piece)}
		onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onpick(c.piece)}
	>
		{#if c.open}
			<circle cx={at[0]} cy={at[1]} {r} class="open" class:picked />
			<Follower
				seat={me}
				x={at[0]}
				y={at[1] + 5}
				lying={c.feature.kind === 'field'}
				opacity={picked ? 1 : 0.55}
				scale={picked ? 0.8 : 0.6}
			/>
		{:else}
			<circle
				cx={at[0]}
				cy={at[1]}
				r={r * 0.6}
				class="held"
				style="stroke: {c.feature.holders.length
					? `var(--seat-${c.feature.holders[0]})`
					: 'var(--mw-edge)'}"
			/>
			<path
				d="M{at[0] - r * 0.25} {at[1] - r * 0.25}l{r * 0.5} {r * 0.5}M{at[0] + r * 0.25} {at[1] -
					r * 0.25}l{-r * 0.5} {r * 0.5}"
				stroke="var(--ink)"
				stroke-width="1.5"
				pointer-events="none"
			/>
		{/if}
	</g>
{/each}

<style>
	.spot {
		cursor: pointer;
		outline: none;
	}
	.spot:focus-visible circle {
		stroke: var(--accent);
		stroke-width: 4;
	}
	.open {
		fill: var(--surface);
		fill-opacity: 0.35;
		stroke: var(--mw-legal);
		stroke-width: 2;
		stroke-dasharray: 5 3;
	}
	.open.picked {
		fill-opacity: 0.8;
		stroke-dasharray: none;
		stroke-width: 3;
	}
	.held {
		fill: var(--surface);
		fill-opacity: 0.85;
		stroke-width: 2.5;
	}
</style>
