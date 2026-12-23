<!--
	The Corvid Conspiracy's board (UNDERWORLD.md UW11): its four kinds of plot with what each does.
	Yours says how many of each are left and is where you press to lay one; another's only how many
	are out.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/briarwood.js';
	import Sym from '#lib/design/Sym.svelte';
	import type { BoardActs } from './board-acts.js';
	import Press from './Press.svelte';
	import { BW } from './symbols.js';
	import { PLOTS, PLOT_NAME, PLOT_SHORT, PLOT_TEXT } from './tiles/corvid.js';
	import { supplyOf } from './underworld.js';

	let { pub, seat, acts }: { pub: PublicView; seat: number; acts?: BoardActs } = $props();
	const up = $derived(pub.glades.flatMap((g) => (g.plot ? [g.plot] : [])));
	const down = $derived(
		pub.glades.filter((g) => g.tokens.includes('plot') && g.plot === null).length
	);
</script>

<div class="board">
	<p>
		<b>{down}</b> face down · <b>{up.length}</b> face up · <b>{pub.plotSupply}</b> in supply
	</p>
	<ul>
		{#each PLOTS as k (k)}
			{@const left = acts?.plots.length ? supplyOf(acts.plots, k).length : null}
			{@const shown = up.filter((x) => x === k).length}
			<li>
				<Press
					item={acts?.of(`scheme-${k}`)}
					chosen={acts?.chosen}
					says="{left === null ? '' : `${left} of 2 left. `}{PLOT_TEXT[k]}"
					tip={PLOT_TEXT[k]}
				>
					<span class="in">
						<Sym set={BW} of="plot" {seat} size={24} />
						<span>
							<b>{PLOT_NAME[k]}</b>
							<small>{PLOT_SHORT[k]}</small>
						</span>
						<b class="n">{left ?? (shown || '')}</b>
					</span>
				</Press>
			</li>
		{/each}
	</ul>
</div>

<style>
	.board {
		display: grid;
		gap: 0.4rem;
		font-size: 0.78rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.35rem;
	}
	li {
		height: 3.1rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.45rem;
	}
	.in {
		display: flex;
		height: 100%;
		align-items: center;
		gap: 0.35rem;
		padding: 0 0.4rem;
	}
	.in > span {
		display: grid;
		min-width: 0;
		flex: 1;
		line-height: 1.12;
	}
	small {
		font-size: 0.68rem;
		color: var(--ink-soft);
	}
	.n {
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}
	@container (max-width: 15rem) {
		.in > :global(:first-child) {
			display: none;
		}
	}
</style>
