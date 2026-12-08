<!--
	The Corvid Conspiracy's holdings on its mat (UNDERWORLD.md UW11): plots in supply and on the
	map, and the face-up ones.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { PLOT_NAME } from './tiles/corvid.js';

	let { pub, compact = false }: { pub: PublicView; compact?: boolean } = $props();
	const up = $derived(pub.glades.flatMap((g) => (g.plot ? [g.plot] : [])));
	const placed = $derived(pub.glades.filter((g) => g.tokens.includes('plot')).length);
</script>

<div class="flex flex-col gap-1.5 text-xs">
	<p class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span>Plots in supply: <b class="tabular-nums">{pub.plotSupply}</b></span>
		<span>On the map: <b class="tabular-nums">{placed}</b></span>
	</p>
	{#if up.length && !compact}
		<ul class="flex flex-wrap gap-1" aria-label="Face-up plots">
			{#each up as k, i (i)}<li class="chip">{PLOT_NAME[k]}</li>{/each}
		</ul>
	{/if}
</div>

<style>
	.chip {
		border: 1px solid var(--line-strong);
		background: var(--surface);
		border-radius: 0.4rem;
		padding: 0.15rem 0.4rem;
	}
</style>
