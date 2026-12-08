<!--
	The Underground Duchy's board: the turn across, then the ministers (swayed ones act in
	Parliament), the crowns left, and the buildings, tunnels and the Burrow (UNDERWORLD.md UW10).
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import CardFace from '../CardFace.svelte';
	import type { Guide } from '../faction.js';
	import { MINISTER_NAME, MINISTER_RANK, MINISTER_TEXT, SWAY_POINTS } from '../underworld.js';
	import TurnGuide from './TurnGuide.svelte';

	let { pub, guide }: { pub: PublicView; seat: number; guide: Guide } = $props();
	const d = $derived(pub.duchy!);
	const ALL = [
		'foremole',
		'captain',
		'marshal',
		'brigadier',
		'banker',
		'mayor',
		'duchessOfMud',
		'baronOfDirt',
		'earlOfStone'
	] as const;
	const RANKS = ['squire', 'noble', 'lord'] as const;
	const onMap = (b: 'citadel' | 'market') =>
		pub.glades.reduce((a, g) => a + g.buildings.filter((x) => x === b).length, 0);
	const burrow = $derived(pub.glades[pub.glades.length - 1]?.warriors[6] ?? 0);
</script>

<section class="bw-paper"><TurnGuide {guide} across /></section>

<div class="cols">
	<section class="bw-paper text-xs">
		<h4>Ministers</h4>
		<ul class="flex flex-col gap-1" aria-label="Ministers">
			{#each ALL as m (m)}
				{@const swayed = d.swayed.includes(m)}
				<li class="minister" class:swayed>
					<span class="flex items-baseline justify-between gap-2">
						<b>{MINISTER_NAME[m]}</b>
						<span class="text-ink-soft">
							{MINISTER_RANK[m]}{swayed ? ', swayed' : d.unswayed.includes(m) ? '' : ', gone'}
						</span>
					</span>
					<span class="text-ink-soft">{MINISTER_TEXT[m]}</span>
				</li>
			{/each}
		</ul>
	</section>

	<div class="flex min-w-0 flex-col gap-3">
		<section class="bw-paper text-xs">
			<h4>Crowns left</h4>
			<ul class="flex gap-2" aria-label="Crowns left">
				{#each RANKS as r, i (r)}
					<li class="chip">
						{r} <b class="tabular-nums">{d.crowns[i]}</b>
						<span class="text-ink-soft">+{SWAY_POINTS[r]}</span>
					</li>
				{/each}
			</ul>
			<p class="mt-1.5">
				Price of Failure: lose buildings and the highest swayed minister goes home, its crown with
				it.
			</p>
		</section>
		<section class="bw-paper text-xs">
			<h4>Pieces</h4>
			<ul class="flex flex-wrap gap-2">
				<li class="chip">Citadels on the map <b class="tabular-nums">{onMap('citadel')}/3</b></li>
				<li class="chip">Markets on the map <b class="tabular-nums">{onMap('market')}/3</b></li>
				<li class="chip">Tunnels in supply <b class="tabular-nums">{d.tunnels}</b></li>
				<li class="chip">Warriors in the Burrow <b class="tabular-nums">{burrow}</b></li>
				<li class="chip">Warriors in supply <b class="tabular-nums">{d.warriors}</b></li>
			</ul>
		</section>
		{#if pub.shown.length}
			<section class="bw-paper text-xs">
				<h4>Revealed this turn</h4>
				<ul class="flex flex-wrap gap-1" aria-label="Revealed this turn">
					{#each pub.shown as c (c.card)}<li><CardFace face={c.face} small /></li>{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

<style>
	.cols {
		display: grid;
		gap: 0.75rem;
	}
	@container (min-width: 46rem) {
		.cols {
			grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		}
	}
	.minister {
		display: flex;
		flex-direction: column;
		border-radius: 0.4rem;
		border: 1px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.25rem 0.5rem;
	}
	.minister.swayed {
		border-color: var(--accent);
		border-width: 2px;
	}
	.chip {
		border: 1px solid var(--line-strong);
		background: var(--surface);
		border-radius: 0.4rem;
		padding: 0.15rem 0.5rem;
	}
</style>
