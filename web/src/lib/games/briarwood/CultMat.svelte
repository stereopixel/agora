<!--
	The Lizard Cult's holdings on its mat (RIVERFOLK.md RV10): the Outcast, acolytes, each suit's
	gardens on the map with what scoring it gives now, and the cards revealed this Day.
-->
<script lang="ts">
	import type { Cult } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import CardFace from './CardFace.svelte';
	import { SUIT_NAME } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';

	let { cult, compact = false }: { cult: Cult; compact?: boolean } = $props();
	const SUITS = ['fox', 'rabbit', 'mouse'] as const;
	/** Points the Score ritual gives with n gardens of a suit out. */
	const POINTS = [0, 0, 2, 2, 3, 4];
</script>

<div class="flex flex-col gap-1.5 text-xs">
	<p class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span class="flex items-center gap-1">
			Outcast:
			{#if cult.outcast}
				<SuitGlyph suit={cult.outcast} size={18} />
				<b>{SUIT_NAME[cult.outcast]}{cult.hated ? ', Hated' : ''}</b>
			{:else}
				<span class="text-ink-soft">not named</span>
			{/if}
		</span>
		<span>Acolytes: <b class="tabular-nums">{cult.acolytes}</b></span>
	</p>
	<ul class="flex flex-wrap gap-1" aria-label="Gardens on the map">
		{#each SUITS as suit, i (suit)}
			<li
				class="chip flex items-center gap-1 rounded-md tabular-nums"
				{@attach tooltip(
					`${cult.gardens[i]} ${SUIT_NAME[suit]} garden${cult.gardens[i] === 1 ? '' : 's'} out: Score gives ${POINTS[cult.gardens[i]]}.`
				)}
			>
				<SuitGlyph {suit} size={16} />
				<b>{cult.gardens[i]}</b>
				{#if !compact}<span class="text-ink-soft">scores {POINTS[cult.gardens[i]]}</span>{/if}
			</li>
		{/each}
	</ul>
	{#if cult.revealed.length && !compact}
		<ul class="flex flex-wrap gap-1" aria-label="Revealed this Day">
			{#each cult.revealed as c (c.card)}<li><CardFace face={c.face} small /></li>{/each}
		</ul>
	{/if}
</div>

<style>
	.chip {
		border: 1px solid var(--line-strong);
		background: var(--surface);
		padding: 0.15rem 0.4rem;
	}
</style>
