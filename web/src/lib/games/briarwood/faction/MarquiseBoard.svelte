<!-- The Marquise's board: its turn down the left, its three building tracks beside it. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import { RULES, WORKS, WORKS_NAME } from '../data.js';
	import type { Guide } from '../faction.js';
	import { GLYPHS } from '../mat.js';
	import Space from './Space.svelte';
	import TurnGuide from './TurnGuide.svelte';

	let { pub, seat, guide }: { pub: PublicView; seat: number; guide: Guide } = $props();
	const s = $derived(pub.marquise!);
</script>

<div class="cols">
	<section class="bw-paper"><TurnGuide {guide} /></section>
	<section class="bw-paper self-start">
		<h4>Buildings</h4>
		<div class="track text-xs">
			<span class="font-semibold">Timber</span>
			<ol class="six">
				{#each RULES.worksCost as cost, i (i)}
					<li class="flex items-center justify-center gap-0.5 font-bold tabular-nums">
						<svg viewBox={GLYPHS.timber.viewBox} class="size-4" aria-hidden="true">
							<path d={GLYPHS.timber.d} fill="none" stroke="currentColor" stroke-width="2.4" />
						</svg>
						{cost}
					</li>
				{/each}
			</ol>
			{#each WORKS as w, k (w)}
				<span class="self-center font-semibold">{WORKS_NAME[w]}</span>
				<ol class="six" aria-label="{WORKS_NAME[w]} track">
					{#each RULES.worksPoints[k] as points, i (i)}
						<Space
							piece={w}
							{seat}
							{points}
							out={i < s.built[k]}
							next={i === s.built[k]}
							card={w === 'lodge' && RULES.lodgeDraws.includes(i + 1)}
							label="{WORKS_NAME[w]} {i + 1}: {RULES.worksCost[i]} timber, {points} points{i <
							s.built[k]
								? ', built'
								: ''}"
						/>
					{/each}
				</ol>
			{/each}
		</div>
		<p class="mt-2 text-center text-xs text-ink-soft">
			Left to right: the cost of your 1st to 6th building of a kind, and the points it scores.
		</p>
		<p class="mt-1 text-center text-xs">
			Warriors in supply: <b class="tabular-nums">{s.warriors}</b>
		</p>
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
	.track {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.4rem 0.5rem;
	}
	.six {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.25rem;
	}
</style>
