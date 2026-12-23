<!--
	A ship part on the shared `GameCard`: its maker's badge is its picture. For sale (`shop`) it
	shows its price and the cards it puts in its owner's deck; on a ship, its name and what it does.
	An empty socket when `id` is null.
-->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import type { Kind } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import Glyph from './Glyph.svelte';
	import { KIND_NAME, MAKER_COLOR, MAKER_NAME, reqOfKind, shipPartDef } from './data.js';
	import { paint } from './paint.js';

	interface Props {
		id: number | null;
		/** In the Armory: its price and the cards it adds. */
		shop?: boolean;
		on?: boolean;
		lit?: boolean;
		dim?: boolean;
		onclick?: () => void;
	}
	let { id, shop = false, on = false, lit = false, dim = false, onclick }: Props = $props();
	const art = useArt('driftwake');
	const d = $derived(id === null ? null : shipPartDef(id));
	const adds = $derived.by(() => {
		const n = new Map<Kind, number>();
		for (const k of d?.adds ?? []) n.set(k, (n.get(k) ?? 0) + 1);
		return [...n];
	});
</script>

{#if d}
	{#snippet badge()}<img src={paint.maker(d.maker, art())} alt="" />{/snippet}
	{#snippet picture()}
		{#if shop}<span class="badge">{@render badge()}</span>{/if}
	{/snippet}
	{#snippet cost()}<img src={paint.credits(art())} alt="" />{d.cost}{/snippet}
	{#snippet rules()}
		<span class="adds">
			{adds.length ? 'Adds' : 'Adds no cards'}
			{#each adds as [k, n] (k)}<span>
					<Glyph name={reqOfKind(k) ?? 'miss'} size={14} tone />{n > 1 ? `${n} ` : ''}{KIND_NAME[k]}
				</span>{/each}
		</span>
	{/snippet}
	<GameCard
		fill
		{picture}
		name={d.name}
		lead={shop ? undefined : badge}
		cost={shop ? cost : undefined}
		kind={shop ? MAKER_NAME[d.maker] : ''}
		text={d.text}
		rules={shop ? rules : undefined}
		tone={MAKER_COLOR[d.maker]}
		label={d.name}
		{on}
		{lit}
		{dim}
		{onclick}
	/>
{:else}
	<div class="empty">Empty socket</div>
{/if}

<style>
	/* in the upper half: the text covers the rest */
	.badge {
		position: absolute;
		inset: 17% 0 48%;
		display: grid;
		place-items: center;
	}
	.badge img {
		width: auto;
		max-width: 70%;
		height: 100%;
		min-height: 0;
		object-fit: contain;
	}
	.adds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.45rem;
		border-top: 1px solid color-mix(in srgb, var(--card-ink) 30%, transparent);
		padding-top: 0.2rem;
		font-weight: 700;
	}
	.adds span {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	.empty {
		display: grid;
		height: 100%;
		min-height: 2rem;
		place-items: center;
		border: 2px dashed var(--line-strong);
		border-radius: 0.7rem;
		color: var(--ink-soft);
		font-size: 0.8rem;
	}
</style>
