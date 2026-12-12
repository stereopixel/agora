<!--
	Your active businesses on the town board, styled as compact M16 `well` rows with pixel trade
	icons, completion progress (`3/4`), and yearly income.
-->
<script lang="ts">
	import { TRADES, marksShort, type PublicView } from '#lib/engine/quayside.js';
	import TradeTile from './TradeTile.svelte';

	let { pub, me }: { pub: PublicView | null; me: number } = $props();
	const mineB = $derived((pub?.businesses ?? []).filter((b) => b.owner === me));
	const multi = $derived(
		mineB.filter((b) => b.lots.length > 1).sort((a, b) => b.income - a.income)
	);
	const singles = $derived(mineB.filter((b) => b.lots.length === 1));
</script>

{#if mineB.length}
	<ul class="biz-list" aria-label="Your businesses">
		{#each multi as b (b.lots[0])}
			{@const full = TRADES[b.trade].full}
			{@const done = b.lots.length >= full}
			<li class="biz-row well" class:done>
				<span class="icon"><TradeTile trade={b.trade} size="sm" /></span>
				<span class="name truncate">
					{TRADES[b.trade].name}
					<span class="size tabular-nums" class:done>{b.lots.length}/{full}</span>
				</span>
				<span class="inc tabular-nums">+{marksShort(b.income)}</span>
			</li>
		{/each}
		{#if singles.length}
			<li class="biz-row well single">
				<span class="name">
					{singles.length} single {singles.length === 1 ? 'shop' : 'shops'}
				</span>
				<span class="inc tabular-nums">
					+{marksShort(singles.reduce((a, b) => a + b.income, 0))}
				</span>
			</li>
		{/if}
	</ul>
{/if}

<style>
	.biz-list {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.biz-row {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.25rem 0.5rem;
		font-size: 0.8rem;
		color: var(--on-plate);
	}
	.biz-row.done {
		border-color: var(--on-plate-hot);
	}
	.biz-row.single {
		color: var(--on-plate-soft);
	}
	.icon {
		display: grid;
		place-items: center;
		flex: none;
	}
	.name {
		min-width: 0;
		flex: 1;
		font-weight: 600;
	}
	.size {
		margin-left: 0.25rem;
		font-size: 0.72rem;
		font-weight: 650;
		color: var(--on-plate-soft);
	}
	.size.done {
		color: var(--on-plate-hot);
	}
	.inc {
		flex: none;
		font-weight: 750;
	}
</style>
