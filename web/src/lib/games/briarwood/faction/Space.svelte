<!--
	One space of a track on a faction board: the piece that still waits on it, what placing it
	scores, and whether a card comes with it. Once the piece is out the space is bare; the next one
	is ringed.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import Piece from '../board/Piece.svelte';

	let {
		piece,
		seat,
		points,
		out,
		next,
		card = false,
		round = false,
		label
	}: {
		/** The render waiting here. */
		piece: string;
		seat: number;
		points: number;
		out: boolean;
		next: boolean;
		card?: boolean;
		round?: boolean;
		label: string;
	} = $props();
</script>

<li class="space" class:out class:next class:round aria-label={label} {@attach tooltip(label)}>
	<span class="art" aria-hidden="true">
		{#if !out}
			<svg viewBox="-30 -50 60 56" class="size-full">
				<Piece id={piece} x={0} y={0} tint="var(--seat-{seat})" scale={1.05}>
					<rect x="-14" y="-30" width="28" height="28" rx="6" fill="var(--seat-{seat})" />
				</Piece>
			</svg>
		{:else}
			<span class="done">out</span>
		{/if}
	</span>
	<b class="tabular-nums">+{points}</b>
	{#if card}<span class="card">+1 card</span>{/if}
</li>

<style>
	.space {
		display: flex;
		min-width: 0;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		border-radius: 0.5rem;
		border: 2px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.2rem 0.1rem;
		font-size: 0.75rem;
		line-height: 1.1;
	}
	.space.round {
		border-radius: 999px;
		padding-block: 0.4rem;
	}
	.space.out {
		background: var(--sunken);
		border-style: dashed;
	}
	.space.next {
		border-color: var(--bw-card-ink);
		box-shadow: 0 0 0 2px var(--accent);
	}
	.art {
		display: grid;
		width: 100%;
		max-width: 2.6rem;
		aspect-ratio: 1;
		place-items: center;
	}
	.done {
		font-size: 0.65rem;
		color: var(--ink-soft);
	}
	.card {
		font-size: 0.6rem;
		font-weight: 700;
		white-space: nowrap;
	}
</style>
