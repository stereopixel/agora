<script lang="ts">
	import { TRADES, marks, type PublicView } from '#lib/engine/quayside.js';

	let { pub, me }: { pub: PublicView | null; me: number } = $props();
	const mineB = $derived((pub?.businesses ?? []).filter((b) => b.owner === me));
	const singles = $derived(mineB.filter((b) => b.lots.length === 1));
</script>

{#if mineB.length}
	<span class="block space-y-0.5 text-xs">
		{#each mineB.filter((b) => b.lots.length > 1) as b (b.lots[0])}
			<span class="flex items-center gap-1.5">
				<span class="swatch" style="--t: var(--trade-{b.trade})" aria-hidden="true"></span>
				<span class="min-w-0 flex-1 truncate">
					{TRADES[b.trade].name}
					<span class="text-ink-soft tabular-nums">{b.lots.length}/{TRADES[b.trade].full}</span>
				</span>
				<span class="tabular-nums">{marks(b.income)}</span>
			</span>
		{/each}
		{#if singles.length}
			<span class="flex items-center gap-1.5 text-ink-soft">
				<span class="min-w-0 flex-1">
					{singles.length} single {singles.length === 1 ? 'shop' : 'shops'}
				</span>
				<span class="tabular-nums">{marks(singles.reduce((a, b) => a + b.income, 0))}</span>
			</span>
		{/if}
	</span>
{/if}

<style>
	.swatch {
		width: 0.65rem;
		height: 0.65rem;
		flex: none;
		border-radius: 0.2rem;
		background: var(--t);
	}
</style>
