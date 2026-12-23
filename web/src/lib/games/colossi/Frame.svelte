<!--
	Colossi's arrangement of the table's regions (docs/ui-standard.md): the table seen from your seat.
	The neighbours sit left and right of your city, the others along the top, and your hand lies whole
	along the bottom with what to do beside it. On a phone the two neighbours share a row, and what to do
	with a picked card opens over the cities (`dock`), since the hand fills the width.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { compactLandscape, tableSideMat } from '#lib/design/table/placement.svelte.js';

	interface Props {
		/** Players beyond the neighbours; none at three seats. */
		others?: Snippet<[{ tight: boolean }]>;
		left: Snippet<[{ tight: boolean }]>;
		right: Snippet<[{ tight: boolean }]>;
		mine: Snippet<[{ tight: boolean }]>;
		hand: Snippet<[{ tight: boolean }]>;
		/** Beside the hand; on a phone over the cities, when `docked`. */
		turn: Snippet<[{ wide: boolean }]>;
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
		left,
		right,
		mine,
		hand,
		turn,
		docked,
		sides = false,
		over,
		full,
		bar,
		wide = $bindable(false)
	}: Props = $props();
	$effect.pre(() => {
		wide = tableSideMat.current;
	});
	const short = $derived(compactLandscape.current);
	let barH = $state(0);
	$effect(() => {
		const root = document.documentElement.style;
		root.setProperty('--table-bar-h', `${barH}px`);
		return () => root.removeProperty('--table-bar-h');
	});
</script>

<div class="layout" class:wide={tableSideMat.current} class:short class:sides>
	{#if full}<div class="full" data-region="board">{@render full()}</div>
	{:else if tableSideMat.current}
		{#if others}<div class="others" data-region="opponents">
				{@render others({ tight: short })}
			</div>{/if}
		<div class="cities" data-region="board" data-board>
			{@render left({ tight: short })}
			{@render mine({ tight: short })}
			{@render right({ tight: short })}
			{@render over?.()}
		</div>
		{#if !sides}<div class="yours" data-region="me">
				{@render hand({ tight: false })}
				{@render turn({ wide: true })}
			</div>{/if}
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
			{#if docked}<div class="dock">{@render turn({ wide: false })}</div>{/if}
		</div>
		{#if !sides}<div class="yours" data-region="me">{@render hand({ tight: true })}</div>{/if}
	{/if}
	<div class="bar" data-region="bar" bind:offsetHeight={barH}>
		{@render bar({ wide: tableSideMat.current, short })}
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
	.wide:not(:has(> .others)) {
		grid-template-rows: minmax(0, 1fr) auto;
		grid-auto-rows: auto;
	}
	.others {
		display: grid;
		min-width: 0;
		gap: 0.375rem;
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
	.wide .cities {
		grid-template-columns: minmax(0, 11fr) minmax(0, 24fr) minmax(0, 11fr);
		gap: 0.5rem;
	}
	.sides.wide .cities {
		grid-template-columns: minmax(0, 7fr) minmax(0, 30fr) minmax(0, 7fr);
	}
	.yours {
		min-width: 0;
	}
	/* one height whatever is picked, so the cities never move */
	.wide .yours {
		display: grid;
		height: var(--co-hand, clamp(13.5rem, 33dvh, 18rem));
		grid-template-columns: minmax(0, 1fr) clamp(14.5rem, 23vw, 21rem);
		grid-template-rows: minmax(0, 1fr);
		align-items: stretch;
		gap: 0.6rem;
	}
	.layout:not(.wide) .yours {
		height: 17rem;
	}
	.full {
		min-height: 0;
		grid-row: 1 / -2;
	}
	.bar {
		min-width: 0;
		container-type: inline-size;
		padding-bottom: calc(0.4rem + env(safe-area-inset-bottom));
	}
	.dock {
		position: absolute;
		z-index: 5;
		inset: auto 0 0;
		border: 2px solid var(--ink);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		padding: 0.6rem;
	}
	.short .yours {
		height: 9.5rem;
	}
</style>
