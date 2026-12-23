<!--
	A Briarwood card on the shared `GameCard`: its suit before the name, the suits it takes to craft
	where a cost goes, and what it is with its picture on the type line. `small`: one line (the Edict,
	the discard pile). A hidden card (`face` null) shows the woodland back.
-->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import CardStrip from '#lib/design/CardStrip.svelte';
	import { ITEM_NAME, SUIT_NAME, cardOf, cardText } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { cardArt, emblemPic } from './px.js';

	interface Props {
		face: number | null;
		/** Compact: one line (the Edict, the discard pile). */
		small?: boolean;
		/** In a fan, where its neighbour covers half the text: what it is, without the text. */
		fanned?: boolean;
		/** Fills its box instead of keeping a card's shape. */
		fill?: boolean;
		/** Laid out on its own: its whole name even when very small. */
		alone?: boolean;
		glow?: boolean;
		dim?: boolean;
		selected?: boolean;
	}
	let {
		face,
		small = false,
		fanned = false,
		fill = false,
		alone = false,
		glow = false,
		dim = false,
		selected = false
	}: Props = $props();
	const d = $derived(face === null ? undefined : cardOf(face));
	const emblem = $derived.by(() => {
		if (!d) return '';
		switch (d.kind.type) {
			case 'item':
				return `item-${d.kind.item}`;
			case 'persistent':
				return 'emblem-keep';
			default:
				return `emblem-${d.kind.type}`;
		}
	});
	const kind = $derived.by(() => {
		if (!d) return '';
		switch (d.kind.type) {
			case 'item':
				return `${ITEM_NAME[d.kind.item]} +${d.kind.points}`;
			case 'persistent':
				return 'Keep';
			case 'wrath':
				return 'Wrath';
			case 'ambush':
				return 'Ambush';
			case 'dominance':
				return 'Dominance';
		}
	});
	const effect = $derived(d ? cardText(d) : '');
</script>

{#if !d}
	<div class="back card aspect-[5/7] size-full rounded-xl" aria-hidden="true"></div>
{:else if small}
	<CardStrip name={d.name} tone="var(--bw-{d.suit})" {glow} {dim} {selected} class="w-full">
		{#snippet lead()}
			<SuitGlyph suit={d.suit} size={18} />
		{/snippet}
	</CardStrip>
{:else}
	{#snippet lead()}<SuitGlyph suit={d.suit} size={24} />{/snippet}
	{#snippet cost()}
		{#each d.cost as c, i (i)}
			{#if c === 'any'}
				<span class="any" role="img" aria-label="any suit"></span>
			{:else}<SuitGlyph suit={c.suit} size={20} />{/if}
		{/each}
	{/snippet}
	{#snippet side()}<img src={emblemPic(emblem)} alt="" draggable="false" />{/snippet}
	<GameCard
		art={cardArt(d.suit)}
		pos="center 22%"
		name={d.name}
		{lead}
		cost={d.cost.length ? cost : undefined}
		{kind}
		{side}
		text={fanned ? '' : effect}
		tone="var(--bw-{d.suit})"
		{fill}
		{alone}
		on={selected}
		lit={glow}
		{dim}
		label="{d.name}, {SUIT_NAME[d.suit]}: {effect}"
	/>
{/if}

<style>
	.any {
		display: inline-block;
		width: clamp(0.9rem, 10cqw, 1.7rem);
		height: clamp(0.9rem, 10cqw, 1.7rem);
		border-radius: 50%;
		border: 1.5px solid var(--bw-card-edge);
		background: conic-gradient(
			var(--bw-fox) 0 25%,
			var(--bw-rabbit) 0 50%,
			var(--bw-bird) 0 75%,
			var(--bw-mouse) 0
		);
	}
	.back {
		background: repeating-linear-gradient(
			45deg,
			var(--back-a, var(--bw-forest)) 0 6px,
			var(--back-b, var(--bw-forest-2)) 6px 12px
		);
		border: 2px solid var(--bw-card);
	}
</style>
