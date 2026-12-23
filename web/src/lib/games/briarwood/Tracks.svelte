<!--
	The Marquise's building tracks (RULES.md R6.3.6): for each kind, six spaces showing the timber
	the next one costs and the points it uncovers; built ones are marked. Numbers come from the
	engine's tables.
-->
<script lang="ts">
	import type { Marquise } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import { RULES, WORKS, WORKS_NAME } from './data.js';
	import { worksSpaceHelp } from './explain.js';
	import { bwPic } from './symbols.js';

	interface Props {
		marquise: Marquise;
	}
	let { marquise }: Props = $props();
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
						{@attach tooltip(worksSpaceHelp(w, i, marquise.built[k]))}
						aria-label="{WORKS_NAME[w]} {i + 1}: {cost} timber, {RULES.worksPoints[k][
							i
						]} points{built ? ', built' : ''}"
					>
						<span class="font-semibold">+{RULES.worksPoints[k][i]}</span>
						<span class="flex items-center gap-0.5">
							{cost}<img
								src={bwPic('timber')}
								alt=""
								class="size-3.5 object-contain"
								draggable="false"
							/>
						</span>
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
	/* a slim card (a tablet on its side) has room for the numbers; the hint says what they are */
	@container (max-width: 15rem) {
		.space img {
			display: none;
		}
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
