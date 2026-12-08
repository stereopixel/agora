<!--
	The Riverfolk Company's holdings on its mat (RIVERFOLK.md RV11): funds, payments and committed
	warriors, the trade posts out, and the prices of its services.
-->
<script lang="ts">
	import { SERVICES, type Company } from '#lib/engine/briarwood.js';
	import { SERVICE_NAME } from './data.js';

	let { company, compact = false }: { company: Company; compact?: boolean } = $props();
	const sum = (b: number[]) => b.reduce((a, x) => a + x, 0);
</script>

<div class="flex flex-col gap-1.5 text-xs">
	<p class="flex flex-wrap items-center gap-x-3 gap-y-1">
		<span>Funds: <b class="tabular-nums">{sum(company.funds)}</b></span>
		<span>Committed: <b class="tabular-nums">{sum(company.committed)}</b></span>
		<span>Payments: <b class="tabular-nums">{sum(company.payments)}</b></span>
		<span>Posts: <b class="tabular-nums">{9 - sum(company.posts)}</b></span>
	</p>
	<ul class="flex flex-wrap gap-1" aria-label="Service prices">
		{#each SERVICES as s, i (s)}
			<li class="chip rounded-md tabular-nums">
				{compact ? SERVICE_NAME[s].split(' ')[0] : SERVICE_NAME[s]}: <b>{company.prices[i]}</b>
			</li>
		{/each}
	</ul>
</div>

<style>
	.chip {
		border: 1px solid var(--line-strong);
		background: var(--surface);
		padding: 0.15rem 0.4rem;
	}
</style>
