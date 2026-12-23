<!--
	Your businesses, as chips two to a row: the trade's tile, its name and size (`3/4`, green when
	complete) and what it earns a year; your single shops share one full-width chip. `titled`: a
	heading of its own ("Your businesses · 3 active"), for when it sits under a rule in your card
	(wide layouts) rather than in a section the frame heads (the phone sheet's tab).
-->
<script lang="ts">
	import { TRADES, marksShort, type PublicView } from '#lib/engine/quayside.js';
	import Sym from '#lib/design/Sym.svelte';
	import { QS } from './symbols.js';
	import TradeTile from './TradeTile.svelte';

	let {
		pub,
		me,
		titled = false
	}: { pub: PublicView | null; me: number; titled?: boolean } = $props();
	const mineB = $derived((pub?.businesses ?? []).filter((b) => b.owner === me));
	const multi = $derived(
		mineB.filter((b) => b.lots.length > 1).sort((a, b) => b.income - a.income)
	);
	const singles = $derived(mineB.filter((b) => b.lots.length === 1));
	const active = $derived(multi.length + (singles.length ? 1 : 0));
</script>

{#if mineB.length}
	<div class="biz" class:titled>
		{#if titled}
			<p class="head">
				<span>Your businesses</span>
				<span class="note">{active} active</span>
			</p>
		{/if}
		<ul class="chips" aria-label="Your businesses">
			{#each multi as b (b.lots[0])}
				{@const full = TRADES[b.trade].full}
				{@const done = b.lots.length >= full}
				<li class="chip" class:done>
					<TradeTile trade={b.trade} size="sm" full={false} class="no-plate" />
					<span class="what">
						<b class="truncate">{TRADES[b.trade].name}</b>
						<span class="figs">
							<span class="size num" class:done>{b.lots.length}/{full}</span>
							<span class="inc num">+{marksShort(b.income)}</span>
						</span>
					</span>
				</li>
			{/each}
			{#if singles.length}
				<li class="chip wide">
					<Sym set={QS} of="shop" seat={me} size={26} />
					<span class="name">
						{singles.length} single {singles.length === 1 ? 'shop' : 'shops'}
					</span>
					<span class="inc num">
						+{marksShort(singles.reduce((a, b) => a + b.income, 0))}
					</span>
				</li>
			{/if}
		</ul>
	</div>
{/if}

<style>
	.biz {
		position: relative;
		z-index: 2;
	}
	.biz.titled {
		display: grid;
		gap: 0.45rem;
		border-top: 1px solid var(--line);
		padding-top: 0.6rem;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.head .note {
		letter-spacing: 0;
		text-transform: none;
		color: var(--ink);
	}
	.chips {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.chip {
		display: flex;
		min-height: 2.6rem;
		align-items: center;
		gap: 0.45rem;
		border: 1px solid var(--line);
		border-radius: var(--ui-radius, 0.5rem);
		background: var(--surface-2);
		padding: 0.3rem 0.5rem 0.3rem 0.35rem;
		font-size: 0.8rem;
		color: var(--ink);
	}
	.chip.done {
		border-color: var(--good);
	}
	.chip.wide {
		grid-column: 1 / -1;
	}
	.name,
	.what b {
		min-width: 0;
		flex: 1;
		font-weight: 650;
	}
	/* a sidebar is narrow: the name has its own line, its size and income under it */
	.what {
		display: grid;
		min-width: 0;
		flex: 1;
		line-height: 1.2;
	}
	.figs {
		display: flex;
		justify-content: space-between;
		gap: 0.3rem;
	}
	.size {
		font-size: 0.72rem;
		font-weight: 650;
		color: var(--ink-soft);
	}
	.size.done {
		color: var(--good);
		font-weight: 800;
	}
	.inc {
		font-size: 0.75rem;
		font-weight: 750;
		color: var(--good);
	}
	/* the size already shows as 3/4: the tile's plate would say it twice */
	.chip :global(.no-plate .plate) {
		display: none;
	}
</style>
