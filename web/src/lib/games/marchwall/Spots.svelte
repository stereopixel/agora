<!--
	The follower spots on the tile just placed, one for each segment: an open one glows where yours
	would stand, with a symbol for what it is on; a held one shows the colour that holds it. Taps land through the board (`Board`).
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
	/** A symbol for what a spot is on, in a 24-unit box, so a monk's spot and a traveller's look
	 * different at a glance: a tower, a signpost, a cross, a sheaf. */
	const GLYPH: Record<string, string> = {
		town: 'M5 21V8h2.5V5.5h2.5V8h4V5.5h2.5V8H19v13h-5v-5h-4v5z',
		road: 'M11 3h2v18h-2zM5 6h11l3 2.75L16 11.5H5zM19 13H8l-3 2.75L8 18.5h11z',
		priory: 'M10 3h4v5h5v4h-5v9h-4v-9H5V8h5z',
		field:
			'M11 21v-8.5C8 12 6 9.5 6 6.5c3 0 5 2 5 5V9C9 8.5 7.5 6.5 7.5 4c2.6.3 4.5 2.4 4.5 5 0-2.6 1.9-4.7 4.5-5 0 2.5-1.5 4.5-3.5 5v2.5c0-3 2-5 5-5 0 3-2 5.5-5 6V21z'
	};
</script>

{#each choices as c (pieceKey(c.piece))}
	{@const at = boardSpot(tile, c.piece)}
	{@const picked = chosen !== null && samePiece(chosen, c.piece)}
	<g
		role="button"
		tabindex="0"
		data-tut="spot:{pieceKey(c.piece)}"
		aria-label={c.open ? `Send a ${pieceName(c.piece)} here` : `${pieceName(c.piece)}: taken`}
		aria-pressed={picked}
		class="spot"
		onclick={(e) => e.detail === 0 && onpick(c.piece)}
		onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onpick(c.piece)}
	>
		{#if c.open}
			<circle cx={at[0]} cy={at[1]} r={r * 1.7} class="halo" />
			<circle cx={at[0]} cy={at[1]} {r} class="open" class:picked />
			{@const b = r * 0.7}
			<g
				transform="translate({at[0] + r * 1.15} {at[1] - r * 1.15})"
				pointer-events="none"
				class="badge"
			>
				<circle r={b} />
				<path d={GLYPH[c.feature.kind]} transform="scale({(b * 1.3) / 24}) translate(-12 -12)" />
			</g>
			<Follower
				seat={me}
				x={at[0]}
				y={at[1] + 5}
				lying={c.feature.kind === 'field'}
				opacity={picked ? 1 : 0.85}
				scale={picked ? 0.8 : 0.5}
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
	.halo {
		fill: var(--on-plate-hot);
		opacity: 0.5;
		pointer-events: none;
		animation: halo 1.1s ease-in-out infinite alternate;
		transform-box: fill-box;
		transform-origin: center;
	}
	.open {
		fill: white;
		fill-opacity: 0.55;
		stroke: var(--on-plate-hot);
		stroke-width: 2.5;
		vector-effect: non-scaling-stroke;
		filter: drop-shadow(0 0 1.5px black);
	}
	.open.picked {
		fill-opacity: 0.9;
		stroke-width: 4;
	}
	.badge circle {
		fill: var(--plate);
		stroke: var(--on-plate-hot);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
	}
	.badge path {
		fill: var(--on-plate);
	}
	@keyframes halo {
		from {
			transform: scale(0.8);
			opacity: 0.35;
		}
		to {
			transform: scale(1.1);
			opacity: 0.65;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.halo {
			animation: none;
		}
	}
	.held {
		fill: var(--surface);
		fill-opacity: 0.85;
		stroke-width: 2.5;
	}
</style>
