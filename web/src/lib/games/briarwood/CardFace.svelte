<!--
	A Briarwood card (Option B1 — Woodland Cinema, powered by shared `ArtCard`):
	full-bleed woodland painting with painted suit medallion & item/emblem in the top corners,
	centered bold name, kind, readable effect text, and craft-cost suit pips over a deep forest
	scrim. A hidden card (`face` null) shows the woodland back.
-->
<script lang="ts">
	import ArtCard from '#lib/design/ArtCard.svelte';
	import { ITEM_NAME, SUIT_NAME, cardOf, cardText } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { ART } from './px.js';

	interface Props {
		face: number | null;
		/** Compact: one line (the Edict, the discard pile). */
		small?: boolean;
	}
	let { face, small = false }: Props = $props();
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
				return `${ITEM_NAME[d.kind.item]} · ${d.kind.points} pt`;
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
	<div
		class="paper-sm card flex h-8 items-center gap-1.5 rounded-md px-1.5 text-xs font-semibold"
		style:--suit="var(--bw-{d.suit})"
	>
		<SuitGlyph suit={d.suit} size={20} />
		<span class="truncate">{d.name}</span>
	</div>
{:else}
	<div class="bw-card size-full" style:--suit="var(--bw-{d.suit})">
		<ArtCard
			art={ART.href(`card-${d.suit}`)}
			artPos="center 22%"
			aspect="5/7"
			tone="var(--bw-{d.suit})"
			scrim="14 22 16"
			label="{d.name}, {SUIT_NAME[d.suit]}: {effect}"
		>
			{#snippet topLeft()}
				<SuitGlyph suit={d.suit} size={32} class="medal" />
			{/snippet}
			{#snippet topRight()}
				<img src={ART.href(emblem)} alt="" class="emblem" draggable="false" />
			{/snippet}
			{#snippet footer()}
				<p class="name">{d.name}</p>
				<p class="kind">{kind}</p>
				{#if effect}
					<p class="fx">{effect}</p>
				{/if}
				{#if d.cost.length}
					<div class="cost-row" title="Craft cost">
						{#each d.cost as c, i (i)}
							{#if c === 'any'}
								<span class="any" role="img" aria-label="any suit"></span>
							{:else}
								<SuitGlyph suit={c.suit} size={20} class="pip" />
							{/if}
						{/each}
					</div>
				{/if}
			{/snippet}
		</ArtCard>
	</div>
{/if}

<style>
	.bw-card :global(.medal) {
		width: clamp(22px, 24cqw, 34px);
		height: auto;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.65));
	}
	.emblem {
		width: clamp(20px, 23cqw, 34px);
		height: auto;
		max-width: none;
		filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.65));
	}
	.name {
		margin: 0;
		width: 100%;
		font-size: clamp(0.68rem, 13.5cqw, 0.96rem);
		font-weight: 800;
		line-height: 1.12;
		color: var(--on-night, #fff);
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.95);
		word-break: keep-all;
	}
	.kind {
		margin: 0;
		font-size: clamp(0.54rem, 9.5cqw, 0.66rem);
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: color-mix(in srgb, var(--suit) 55%, var(--on-night, #fff));
	}
	.fx {
		margin: 0.14rem 0 0;
		font-size: clamp(0.6rem, 9.8cqw, 0.74rem);
		line-height: 1.24;
		color: rgb(238 244 240 / 0.92);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.cost-row {
		margin-top: 0.25rem;
		padding: 0.15rem 0.5rem;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.1);
		border: 1px solid color-mix(in srgb, var(--suit) 68%, transparent);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
	}
	.cost-row :global(.pip),
	.any {
		width: clamp(14px, 15cqw, 20px);
		height: clamp(14px, 15cqw, 20px);
	}
	.any {
		display: inline-block;
		border-radius: 50%;
		border: 1.5px solid var(--bw-card-edge);
		background: conic-gradient(
			var(--bw-fox) 0 25%,
			var(--bw-rabbit) 0 50%,
			var(--bw-bird) 0 75%,
			var(--bw-mouse) 0
		);
	}
	@container (max-width: 112px) {
		.fx {
			display: none;
		}
		.cost-row {
			margin-top: 0.15rem;
			padding: 0.1rem 0.35rem;
		}
	}
	.paper-sm {
		background: var(--night, var(--surface));
		color: var(--on-night, var(--ink));
		border: 1px solid color-mix(in srgb, var(--suit) 55%, var(--line));
		border-left: 3.5px solid var(--suit);
		box-shadow: var(--shadow-card, 0 1px 3px rgb(0 0 0 / 0.35));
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
