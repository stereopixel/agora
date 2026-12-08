<!--
	The Corvid Conspiracy's board: the turn across, the plot tokens (how many in supply, which lie
	face up on the map) and what each kind does (UNDERWORLD.md UW11).
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import type { Guide } from '../faction.js';
	import { PLOTS, PLOT_NAME, PLOT_TEXT } from '../tiles/corvid.js';
	import TurnGuide from './TurnGuide.svelte';

	let { pub, guide }: { pub: PublicView; seat: number; guide: Guide } = $props();
	const c = $derived(pub.corvid!);
	const placed = $derived(pub.glades.filter((g) => g.tokens.includes('plot')));
	const faceUp = (k: (typeof PLOTS)[number]) => pub.glades.filter((g) => g.plot === k).length;
</script>

<section class="bw-paper"><TurnGuide {guide} across /></section>

<div class="cols">
	<section class="bw-paper text-xs">
		<h4>Plots</h4>
		<p class="flex flex-wrap gap-2">
			<span class="chip">In supply <b class="tabular-nums">{pub.plotSupply}</b></span>
			<span class="chip">On the map <b class="tabular-nums">{placed.length}</b></span>
			<span class="chip">
				Face up <b class="tabular-nums">{pub.glades.filter((g) => g.plot).length}</b>
			</span>
			<span class="chip">Warriors in supply <b class="tabular-nums">{c.warriors}</b></span>
		</p>
		<p class="mt-1.5">
			Each plot you flip scores a point for every face-up plot on the map. Only you know a face-down
			plot's kind; an enemy beside one may try an Exposure.
		</p>
	</section>
	<section class="bw-paper text-xs">
		<h4>The four plots</h4>
		<ul class="flex flex-col gap-1">
			{#each PLOTS as k (k)}
				<li class="plot">
					<span class="flex justify-between gap-2">
						<b>{PLOT_NAME[k]}</b>
						<span class="text-ink-soft">2 in all · {faceUp(k)} face up</span>
					</span>
					<span class="text-ink-soft">{PLOT_TEXT[k]}</span>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.cols {
		display: grid;
		gap: 0.75rem;
	}
	@container (min-width: 46rem) {
		.cols {
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		}
	}
	.chip {
		border: 1px solid var(--line-strong);
		background: var(--surface);
		border-radius: 0.4rem;
		padding: 0.15rem 0.5rem;
	}
	.plot {
		display: flex;
		flex-direction: column;
		border-radius: 0.4rem;
		border: 1px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.25rem 0.5rem;
	}
</style>
