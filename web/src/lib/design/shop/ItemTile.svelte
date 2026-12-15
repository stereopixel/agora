<!--
	One thing for sale, as a game item shop shows it: a glow in its rarity's colour with slow light
	rays (still under reduced motion), its art standing on it, name and kind on a scrim, the price
	in coins and a corner ribbon. Stays dark in both modes, like the shop's showcase. The whole
	tile is one button.
-->
<script lang="ts">
	import Icon from '../Icon.svelte';
	import ItemArt from './ItemArt.svelte';
	import Price from './Price.svelte';
	import type { ShopItem } from '#lib/skins/shop.js';

	interface Props {
		item: ShopItem;
		size?: 'lg' | 'md' | 'sm';
		owned?: boolean;
		/** A corner ribbon ("New", "Save 120"). */
		ribbon?: string;
		/** The game's name, for tiles that mix games. */
		game?: string;
		onclick: () => void;
		class?: string;
	}
	let {
		item,
		size = 'md',
		owned = false,
		ribbon,
		game,
		onclick,
		class: klass = ''
	}: Props = $props();
</script>

<button
	class="tile rarity-{item.rarity} tile-{size} group relative isolate flex flex-col overflow-hidden rounded-2xl text-left text-on-night {klass}"
	{onclick}
>
	<span class="rays" aria-hidden="true"></span>
	<span class="art-box relative grid flex-1 place-items-center pt-4">
		<ItemArt
			{item}
			class="art-size transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-[1.03]"
		/>
	</span>
	<span class="scrim relative z-10 grid gap-0.5 px-3 pt-6 pb-3">
		<span class="text-r-ink text-[0.6875rem] font-bold tracking-[0.12em] uppercase">
			{item.rarity}{game ? ` · ${game}` : ''}
		</span>
		<span class="name font-brand leading-tight font-bold">{item.name}</span>
		<span class="text-sm text-on-night-soft">{item.what}</span>
	</span>
	<span class="absolute top-2.5 right-2.5 z-10">
		{#if owned}
			<span
				class="inline-flex items-center gap-1 rounded-full bg-night/80 px-2 py-0.5 text-sm font-bold"
			>
				<Icon name="check" size={14} /> Owned
			</span>
		{:else}
			<Price coins={item.coins} chip />
		{/if}
	</span>
	{#if ribbon && !owned}
		<span
			class="ribbon absolute top-3 -left-8 z-10 w-28 -rotate-45 bg-ribbon py-0.5 text-center text-xs font-bold text-ribbon-ink"
		>
			{ribbon}
		</span>
	{/if}
</button>

<style>
	.tile {
		background: var(--rarity-bg);
		box-shadow:
			inset 0 0 0 1.5px color-mix(in srgb, var(--glow) 60%, transparent),
			0 8px 24px color-mix(in srgb, var(--night) 22%, transparent);
		transition:
			transform 0.18s,
			box-shadow 0.18s;
	}
	.tile:hover {
		transform: translateY(-2px);
		box-shadow:
			inset 0 0 0 2px var(--glow),
			0 14px 32px color-mix(in srgb, var(--night) 30%, transparent);
	}
	.tile:focus-visible {
		outline: 3px solid var(--glow);
		outline-offset: 3px;
	}
	.rays {
		position: absolute;
		inset: -50%;
		z-index: -1;
		background: repeating-conic-gradient(
			from 0deg at 50% 50%,
			color-mix(in srgb, var(--on-night) 7%, transparent) 0deg 8deg,
			transparent 8deg 22deg
		);
		mask-image: radial-gradient(closest-side, black, transparent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.rays {
			animation: spin 60s linear infinite;
		}
	}
	@keyframes spin {
		to {
			transform: rotate(1turn);
		}
	}
	.scrim {
		background: linear-gradient(transparent, color-mix(in srgb, var(--night) 88%, transparent) 45%);
	}
	.tile-lg {
		min-height: 22rem;
	}
	.tile-lg .name {
		font-size: 1.75rem;
	}
	.tile-md {
		min-height: 15rem;
	}
	.tile-md .name {
		font-size: 1.25rem;
	}
	.tile-sm {
		min-height: 13.5rem;
	}
	.tile-sm .name {
		font-size: 1rem;
	}
	/* the art sizes to the room it has, never pushing the tile taller */
	.art-box {
		min-height: 0;
		container-type: size;
	}
	.art-box :global(.art-size) {
		height: min(88cqh, 66cqw);
		aspect-ratio: 4 / 3;
	}
	.tile-sm .art-box :global(.art-size) {
		aspect-ratio: 1;
	}
</style>
