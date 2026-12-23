<!--
	The Woodland Alliance's board (RULES.md R8): the unrest track (what the next token costs and
	scores), the dens still in the box, and the supporters, face up for the Alliance
	alone. Numbers come from the engine's tables.
-->
<script lang="ts">
	import type { CardView, Alliance } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import { unrestSpaceHelp } from './explain.js';
	import { RULES, SUIT_NAME, UNREST } from './data.js';
	import CardFace from './CardFace.svelte';
	import Sym from '#lib/design/Sym.svelte';
	import { BW } from './symbols.js';
	import SuitGlyph from './SuitGlyph.svelte';

	interface Props {
		alliance: Alliance;
		/** The supporters, when this is your own board. */
		supporters?: CardView[] | null;
	}
	let { alliance, supporters = null }: Props = $props();
	const out = $derived(UNREST - alliance.unrest);
</script>

<div class="flex flex-col gap-1.5 text-xs">
	<ol class="flex flex-wrap gap-1" aria-label="Unrest track">
		{#each RULES.unrestCost as cost, i (i)}
			<li
				class="space flex flex-col items-center justify-center rounded-md tabular-nums"
				class:built={i < out}
				class:next={i === out}
				{@attach tooltip(unrestSpaceHelp(i, out))}
				aria-label="Unrest {i + 1}: {cost} supporter{cost > 1 ? 's' : ''}, {RULES.unrestPoints[
					i
				]} points{i < out ? ', placed' : ''}"
			>
				<span class="font-semibold">+{RULES.unrestPoints[i]}</span>
				<span class="flex items-center gap-0.5">
					{cost}<Sym set={BW} of="supporter" flat size={12} />
				</span>
			</li>
		{/each}
	</ol>
	<p class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span class="flex items-center gap-1">
			Dens to raise:
			{#each alliance.dens as s (s)}
				<SuitGlyph suit={s} size={18} /><span class="sr-only">{SUIT_NAME[s]}</span>
			{:else}
				none
			{/each}
		</span>
	</p>
	{#if supporters?.length}
		<ul class="grid grid-cols-2 gap-1" aria-label="Your supporters">
			{#each supporters as c (c.card)}
				<li><CardFace face={c.face} small /></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.space {
		width: 1.9rem;
		height: 2.4rem;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
	}
	.space.built {
		background: var(--sunken);
		color: var(--ink-soft);
		text-decoration: line-through;
	}
	.space.next {
		border-color: var(--ink);
		border-width: 2px;
	}
</style>
