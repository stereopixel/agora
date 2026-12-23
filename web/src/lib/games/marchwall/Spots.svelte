<!--
	The follower spots on the tile you are laying, one for each part of it: a free one shows the sign
	of what it is on inside the moving dashes, the picked one your follower standing there, a taken
	one the colour that holds it. Taps land through the map (`Board`).
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import { pieceKey, samePiece, type Piece, type Placed } from '#lib/engine/marchwall.js';
	import Follower from './Follower.svelte';
	import { boardSpot, pieceName } from './geometry.js';
	import { signOf } from './symbols.js';
	import type { Choice } from './table.logic.js';

	interface Props {
		tile: Placed;
		choices: readonly Choice[];
		chosen: Piece | null;
		/** Spots wearing the dashes (`marks.ts`). */
		marked: ReadonlySet<string>;
		me: number;
		avatar: string | null;
		onpick: (piece: Piece) => void;
		/** A spot pointed at: its feature lights up. */
		onpoint: (piece: Piece | null) => void;
	}
	let { tile, choices, chosen, marked, me, avatar, onpick, onpoint }: Props = $props();
	const R = 11;
</script>

{#each choices as c (pieceKey(c.piece))}
	{@const at = boardSpot(tile, c.piece)}
	{@const key = pieceKey(c.piece)}
	{@const picked = !!chosen && samePiece(chosen, c.piece)}
	<g
		role="button"
		tabindex={c.open ? 0 : -1}
		data-tut="spot:{key}"
		aria-label={c.open ? `Send a ${pieceName(c.piece)} here` : `${pieceName(c.piece)}: taken`}
		aria-pressed={picked}
		aria-disabled={!c.open}
		class="spot"
		class:open={c.open}
		transform="translate({at[0]} {at[1]})"
		onpointerenter={(e) => e.pointerType === 'mouse' && onpoint(c.piece)}
		onpointerleave={() => onpoint(null)}
		onclick={(e) => e.detail === 0 && onpick(c.piece)}
		onkeydown={(e) => {
			if (e.key !== 'Enter' && e.key !== ' ') return;
			e.preventDefault();
			e.stopPropagation();
			onpick(c.piece);
		}}
	>
		{#if picked}
			<Follower seat={me} x={0} y={5} lying={c.feature.kind === 'field'} badge={avatar} landing />
		{:else if c.open}
			<circle r={R} class="face" />
			<path d={signOf(c.feature.kind).d} transform="scale(0.62) translate(-12 -12)" />
			{#if marked.has(key)}
				<circle r={R} class="act-mark" pathLength="60" style="--act-w: 1.8" />
			{:else}
				<circle r={R} class="edge" />
			{/if}
		{:else}
			<circle
				r="5"
				class="held"
				style:fill={c.feature.holders.length ? seatVar(c.feature.holders[0]) : 'var(--ink-soft)'}
			/>
		{/if}
	</g>
{/each}

<style>
	.spot {
		outline: none;
	}
	.open {
		cursor: pointer;
	}
	.face {
		fill: var(--surface);
	}
	.open:hover .face,
	.open:focus-visible .face {
		fill: var(--accent);
	}
	.open:hover path,
	.open:focus-visible path {
		fill: var(--accent-ink);
	}
	.edge {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1.2;
	}
	path {
		fill: var(--ink);
	}
	.held {
		stroke: var(--surface);
		stroke-width: 1.6;
	}
</style>
