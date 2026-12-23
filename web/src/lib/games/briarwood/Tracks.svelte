<!--
	The Marquise's building tracks (RULES.md R6.3.6): for each kind, six spaces showing the timber
	the next one costs and the points it uncovers; built ones are marked. Numbers come from the
	engine's tables. On your own board each track is the button that builds it.
-->
<script lang="ts">
	import type { Marquise } from '#lib/engine/briarwood.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { BoardActs } from './board-acts.js';
	import Press from './Press.svelte';
	import { RULES, WORKS, WORKS_NAME } from './data.js';
	import { worksSpaceHelp } from './explain.js';
	import { bwPic } from './symbols.js';

	interface Props {
		marquise: Marquise;
		/** Your own board's buttons: each track builds its kind. */
		acts?: BoardActs;
	}
	let { marquise, acts }: Props = $props();
	const chosen = $derived(acts?.chosen);
</script>

{#snippet track(w: (typeof WORKS)[number], k: number)}
	<span class="w-16 shrink-0 font-semibold">{WORKS_NAME[w]}</span>
	<span class="flex min-w-0 flex-1 gap-1">
		{#each RULES.worksCost as cost, i (i)}
			{@const built = i < marquise.built[k]}
			<span
				class="space flex flex-col items-center justify-center rounded-md tabular-nums"
				class:built
				class:next={i === marquise.built[k]}
				{@attach tooltip(worksSpaceHelp(w, i, marquise.built[k]))}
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
			</span>
		{/each}
	</span>
{/snippet}

<ul class="flex flex-col gap-2 text-xs" aria-label="Building tracks">
	{#each WORKS as w, k (w)}
		{@const n = marquise.built[k]}
		{@const says =
			n < RULES.worksCost.length
				? `${n} built. The next costs ${RULES.worksCost[n]} timber for ${RULES.worksPoints[k][n]} points`
				: 'all built'}
		{@const a = acts?.of(`build-${w}`)}
		<li>
			<Press item={a} {chosen} long {says}>
				<span class="track" class:take={!!a}>{@render track(w, k)}</span>
			</Press>
		</li>
	{/each}
</ul>

<style>
	.track {
		display: flex;
		width: 100%;
		align-items: center;
		gap: 0.375rem;
	}
	.take {
		min-height: 2.9rem;
		padding: 0.2rem 0.35rem;
	}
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
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.take {
			min-height: 2.75rem;
			padding-block: 0.1rem;
		}
		.space {
			height: 2.1rem;
		}
	}
</style>
