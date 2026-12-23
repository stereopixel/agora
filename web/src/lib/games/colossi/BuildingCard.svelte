<!-- A building's card, on the shared frame: name and cost, the painting, all it does and what it is
     free with. `offer`: in your hand it also says what building it takes now. -->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import type { Offer } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import { AGES, building, FAMILY_NAMES, leadsTo } from './data.js';
	import Effects from './Effects.svelte';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import { paint } from './paint.js';
	import { besideMarks, cardLabel, whyNot } from './words.js';

	interface Props {
		id: number;
		offer?: Offer | null;
		/** Tight: the marks alone say what it does (a phone's hand); picking it shows the words. */
		tight?: boolean;
		on?: boolean;
		dim?: boolean;
		onclick?: () => void;
	}
	let { id, offer = null, tight = false, on = false, dim = false, onclick }: Props = $props();
	const art = useArt('colossi');
	const b = $derived(building(id));
	const next = $derived(leadsTo(b.name));
	const no = $derived(offer && whyNot(offer));
	const price = $derived(offer?.pays[0] ? offer.pays[0].left + offer.pays[0].right + b.coins : 0);
	const free = $derived(!!offer && !no && (offer.chained || price === 0));
</script>

<GameCard
	art={paint.building(id, art())}
	pos="50% 40%"
	name={b.name}
	tone="var(--co-{b.family})"
	kind="{FAMILY_NAMES[b.family]} · {AGES[b.age - 1].split(' ')[0]}"
	keep
	fill
	{on}
	{dim}
	{onclick}
	label="{cardLabel(id)}{offer
		? ` ${no ?? (free ? 'Free for you' : `${price} coins for you`)}.`
		: ''}"
>
	{#snippet lead()}{#if !tight}<Mark of={b.family} size={20} label="" />{/if}{/snippet}
	{#snippet cost()}
		{#if b.coins || b.cost.some(Boolean)}
			<Goods
				cost={b.cost}
				coins={b.coins}
				size={tight ? (b.cost.reduce((n, c) => n + c, 0) > 4 ? 13 : 15) : 18}
				missing={offer?.missing}
			/>
		{/if}
	{/snippet}
	{#snippet rules()}
		{#each b.effects as e, i (i)}
			{@const says = besideMarks(e)}
			<span class="does">
				<Effects effects={[e]} size={tight ? 18 : 22} />
				{#if !tight && says.noun}{says.noun}{/if}
			</span>
			{#if !tight && says.line}<span>{says.line}</span>{/if}
		{/each}
		{#if !tight && b.after}<span class="free-by">Free with {b.after}</span>{/if}
		{#if !tight && next}<span class="free-by">Makes {next} free</span>{/if}
	{/snippet}
	{#if offer}
		<span class="now" class:no={!!no} class:free>
			{#if no}
				{offer.twin
					? 'Have one'
					: offer.short && !offer.missing.some(Boolean)
						? `${offer.short} short`
						: 'Can’t get'}
				{#if offer.missing.some(Boolean)}<Goods cost={offer.missing} size={15} />{/if}
			{:else if free}
				{#if offer.chained}<Mark of="chain" size={14} label="" />{/if}Free
			{:else}
				Pay <Mark of="coin" size={15} n={price} label="" />
			{/if}
		</span>
	{/if}
</GameCard>

<style>
	.does {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.35rem;
		font-weight: 650;
	}
	.free-by {
		font-size: 0.75rem;
		line-height: 1.2;
	}
	/* what building it takes now, on the picture */
	.now {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		border-radius: 99px;
		background: var(--card-ground);
		padding: 0.15rem 0.5rem;
		font-size: 0.8125rem;
		font-weight: 750;
		line-height: 1.2;
	}
	.now.free {
		background: var(--good);
		color: var(--good-soft);
	}
	.now.no {
		background: var(--danger);
		color: var(--danger-ink);
	}
</style>
