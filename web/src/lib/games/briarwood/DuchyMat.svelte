<!--
	The Underground Duchy's holdings on its mat (UNDERWORLD.md UW10): ministers swayed, crowns left,
	and the Burrow's warriors.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { MINISTER_NAME } from './underworld.js';

	let { pub, compact = false }: { pub: PublicView; compact?: boolean } = $props();
	const d = $derived(pub.duchy!);
	const burrow = $derived(pub.glades[pub.glades.length - 1]?.warriors[6] ?? 0);
</script>

<div class="flex flex-col gap-1.5 text-xs">
	<p class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span>Burrow: <b class="tabular-nums">{burrow}</b></span>
		<span>Crowns: <b class="tabular-nums">{d.crowns.join(' · ')}</b></span>
	</p>
	{#if d.swayed.length}
		<ul class="flex flex-wrap gap-1" aria-label="Swayed ministers">
			{#each d.swayed as m (m)}
				<li class="chip">{MINISTER_NAME[m]}</li>
			{/each}
		</ul>
	{:else if !compact}
		<p class="text-ink-soft">No minister swayed yet.</p>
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
