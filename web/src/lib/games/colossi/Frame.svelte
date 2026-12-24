<!--
	Colossi's arrangement of the table's regions (docs/ui-standard.md): every opponent in one row along
	the top, as they sit (your left neighbour first, your right one last), your city under them, then
	your whole hand, and the bar with what a card can do. On a phone the two neighbours share a row and
	the picked card opens over the cities (`docked`) to be read. A phone on its side has the same parts,
	with the hand on the right.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { compactLandscape, tableSideMat } from '#lib/design/table/placement.svelte.js';

	interface Props {
		/** Players beyond the neighbours; none at three seats. */
		others?: Snippet<[{ tight: boolean }]>;
		/** How many they are. */
		far: number;
		left: Snippet<[{ tight: boolean }]>;
		right: Snippet<[{ tight: boolean }]>;
		mine: Snippet<[{ tight: boolean }]>;
		hand: Snippet<[{ tight: boolean }]>;
		/** The picked card in full, over a phone's cities, when `docked`. */
		picked: Snippet;
		/** Over the bar, at its right end: ways to pay. */
		ways?: Snippet;
		docked: boolean;
		/** Choosing a side: nobody holds cards, so the monuments take the whole height. */
		sides?: boolean;
		/** Over the cities: a story's scene. */
		over?: Snippet;
		/** Instead of everything but the bar: the final count. */
		full?: Snippet;
		bar: Snippet<[{ wide: boolean; short: boolean }]>;
		wide?: boolean;
	}
	let {
		others,
		far,
		left,
		right,
		mine,
		hand,
		picked,
		ways,
		docked,
		sides = false,
		over,
		full,
		bar,
		wide = $bindable(false)
	}: Props = $props();
	const short = $derived(compactLandscape.current);
	$effect.pre(() => {
		wide = tableSideMat.current && !short;
	});
	let barH = $state(0);
	$effect(() => {
		const root = document.documentElement.style;
		root.setProperty('--table-bar-h', `${barH}px`);
		return () => root.removeProperty('--table-bar-h');
	});
</script>

<div class="layout" class:wide class:short class:sides class:crowded={far > 2} style:--far={far}>
	{#if full}<div class="full" data-region="board">{@render full()}</div>
	{:else if wide}
		<div class="others" data-region="opponents">
			{@render left({ tight: false })}
			{@render others?.({ tight: false })}
			{@render right({ tight: false })}
		</div>
		<div class="cities" data-region="board" data-board>
			{@render mine({ tight: false })}
			{@render over?.()}
		</div>
		{#if !sides}<div class="yours" data-region="me">{@render hand({ tight: false })}</div>{/if}
	{:else}
		<div class="others" data-region="opponents">
			{#if others}{@render others({ tight: true })}{/if}
			<div class="pair">
				{@render left({ tight: true })}
				{@render right({ tight: true })}
			</div>
		</div>
		<div class="cities" data-region="board" data-board>
			{@render mine({ tight: true })}
			{@render over?.()}
			{#if docked}<div class="dock">{@render picked()}</div>{/if}
		</div>
		{#if !sides}<div class="yours" data-region="me">{@render hand({ tight: true })}</div>{/if}
	{/if}
	<div class="bar" data-region="bar" bind:offsetHeight={barH}>
		{#if ways}<div class="ways">{@render ways()}</div>{/if}
		{@render bar({ wide, short })}
	</div>
</div>

<style>
	.layout {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr) auto;
		grid-auto-rows: auto;
		gap: 0.375rem;
		background: var(--ground, var(--bg)) center / 40rem;
		padding: 0.375rem 0.5rem 0;
	}
	.wide {
		gap: 0.5rem;
		padding: 0.5rem 0.75rem 0;
	}
	.others {
		display: grid;
		min-width: 0;
		gap: 0.375rem;
	}
	/* one height; the neighbours, whom you trade with and fight, get more of a crowded row */
	.wide .others {
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 0.5rem;
	}
	.wide.crowded .others {
		grid-auto-columns: minmax(0, 1fr);
		grid-template-columns: minmax(0, 1.7fr) repeat(var(--far), minmax(0, 1fr)) minmax(0, 1.7fr);
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.375rem;
	}
	.cities {
		position: relative;
		display: grid;
		min-width: 0;
		min-height: 0;
	}
	.yours {
		min-width: 0;
	}
	/* one height whatever is picked, so the cities never move */
	.wide .yours {
		position: relative;
		height: clamp(13.5rem, 34dvh, 20rem);
	}
	.layout:not(.wide) .yours {
		height: 16rem;
	}
	.full {
		min-height: 0;
		grid-row: 1 / -2;
	}
	.bar {
		position: relative;
		min-width: 0;
		container-type: inline-size;
		padding-bottom: calc(0.4rem + env(safe-area-inset-bottom));
	}
	.ways {
		position: absolute;
		z-index: 6;
		right: 0;
		bottom: calc(100% - 0.1rem);
		max-width: 100%;
	}
	.dock {
		position: absolute;
		z-index: 5;
		inset: auto 0 0;
		display: grid;
		height: 100%;
		grid-template-rows: minmax(0, 1fr);
		place-items: center;
		border-radius: var(--ui-radius-panel);
		background: color-mix(in srgb, var(--surface) 70%, transparent);
		pointer-events: none;
	}
	/* a phone on its side: the neighbours over each other, your city beside them, then your hand */
	.short {
		grid-template-columns: 9.75rem minmax(0, 1fr) 22rem;
		grid-template-rows: auto minmax(0, 1fr) auto;
		gap: 0.25rem 0.375rem;
		padding: 0.25rem 0.5rem 0;
	}
	.short .others {
		display: contents;
	}
	.short .others > :global(.far) {
		grid-column: 1 / 3;
	}
	.short .pair {
		grid-column: 1;
		grid-row: 2;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: repeat(2, minmax(0, 1fr));
	}
	.short .cities {
		grid-column: 2;
		grid-row: 2;
	}
	.short.sides .cities {
		grid-column: 2 / -1;
	}
	.layout.short .yours {
		min-height: 0;
		height: auto;
		grid-column: 3;
		grid-row: 1 / 3;
	}
	.short .bar,
	.short .full {
		grid-column: 1 / -1;
	}
</style>
