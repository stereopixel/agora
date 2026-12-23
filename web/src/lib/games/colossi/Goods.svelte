<!-- Goods as their marks: a cost (one mark for each), or sets where any one will do (`sets`). -->
<script lang="ts">
	import type { GoodSet } from '#lib/engine/colossi.js';
	import { ALL_CRAFT, ALL_RAW, GOODS, goodsIn } from './data.js';
	import Mark from './Mark.svelte';

	interface Props {
		cost?: readonly number[];
		sets?: readonly GoodSet[];
		coins?: number;
		size?: number;
		/** By good: how many of the cost you can't get; drawn struck through. */
		missing?: readonly number[];
		/** A long cost on a small card: the marks laid over one another. */
		close?: boolean;
	}
	let { cost, sets, coins = 0, size = 18, missing, close = false }: Props = $props();
	const each = $derived(
		(cost ?? []).flatMap((n, i) =>
			Array.from({ length: n }, (_, k) => ({ good: GOODS[i], lack: k >= n - (missing?.[i] ?? 0) }))
		)
	);
</script>

<span class="goods" class:close style:--s="{size}px">
	{#if coins}<Mark of="coin" {size} n={coins} label="{coins} to the bank" />{/if}
	{#each each as g, i (i)}
		<span class:lack={g.lack}><Mark of={g.good} {size} /></span>
	{/each}
	{#each sets ?? [] as set, i (i)}
		{@const any = goodsIn(set)}
		{#if any.length === 1}
			<Mark of={any[0]} {size} />
		{:else}
			<span
				class="any"
				class:many={any.length > 2}
				role="img"
				aria-label="{any.join(' or ')}, one a pick"
				title={set === ALL_RAW
					? 'Any raw material, one a pick'
					: set === ALL_CRAFT
						? 'Any crafted good, one a pick'
						: `${any.join(' or ')}, one a pick`}
			>
				{#each any as g, k (g)}{#if k && any.length < 3}<i>/</i>{/if}<Mark
						of={g}
						{size}
						label=""
					/>{/each}
			</span>
		{/if}
	{/each}
</span>

<style>
	.goods {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: calc(var(--s) * 0.14);
	}
	.any {
		display: inline-flex;
		align-items: center;
		border-radius: 99px;
		background: color-mix(in srgb, currentColor 14%, transparent);
		padding: 0 0.15em;
	}
	/* any of three or four: laid over one another */
	.many > :global(.mark + .mark) {
		margin-left: calc(var(--s) * -0.38);
	}
	.close > span + span {
		margin-left: -0.35rem;
	}
	.any i {
		font-style: normal;
		font-weight: 800;
		opacity: 0.7;
	}
	.lack {
		position: relative;
		border-radius: 50%;
		outline: 2px dashed var(--danger);
		outline-offset: -1px;
	}
	.lack :global(img) {
		opacity: 0.45;
	}
</style>
