<!--
	The Marquise's building tracks (RULES.md R6.3.6): for each kind, six spaces showing the timber
	the next one costs and the points it uncovers; built ones are marked. Numbers come from the
	engine's tables. `compact` for an opponent's mat.
-->
<script lang="ts">
	import type { Marquise } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import { RULES, WORKS, WORKS_NAME } from './data.js';
	import { worksSpaceHelp } from './explain.js';
	import { GLYPHS } from './mat.js';

	interface Props {
		marquise: Marquise;
		compact?: boolean;
	}
	let { marquise, compact = false }: Props = $props();
</script>

<div class="flex flex-col gap-1.5 text-xs" aria-label="Building tracks">
	{#each WORKS as w, k (w)}
		<div class="flex items-center gap-1.5">
			<span class="w-16 shrink-0 font-semibold">{WORKS_NAME[w]}</span>
			<ol class="flex min-w-0 flex-1 gap-1">
				{#each RULES.worksCost as cost, i (i)}
					{@const built = i < marquise.built[k]}
					<li
						class="space flex flex-col items-center justify-center rounded-md tabular-nums"
						class:built
						class:next={i === marquise.built[k]}
						class:compact
						{@attach tooltip(worksSpaceHelp(w, i, marquise.built[k]))}
						aria-label="{WORKS_NAME[w]} {i + 1}: {cost} timber, {RULES.worksPoints[k][
							i
						]} points{built ? ', built' : ''}"
					>
						{#if compact}
							<span>{RULES.worksPoints[k][i]}</span>
						{:else}
							<span class="font-semibold">+{RULES.worksPoints[k][i]}</span>
							<span class="flex items-center gap-0.5">
								{cost}<svg viewBox={GLYPHS.timber.viewBox} class="size-3" aria-hidden="true">
									<path d={GLYPHS.timber.d} fill="none" stroke="currentColor" stroke-width="2.4" />
								</svg>
							</span>
						{/if}
					</li>
				{/each}
			</ol>
		</div>
	{/each}
</div>

<style>
	.space {
		/* six across, narrower in a slim column */
		min-width: 0;
		max-width: 2.4rem;
		flex: 1 1 0;
		height: 2.4rem;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
	}
	.space.compact {
		max-width: 1.5rem;
		height: 1.5rem;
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
