<!--
	One style to pick: its swatch, its name and what it takes (Free, Owned, or its price in coins).
	A button when it can be picked (pressed when it's the one in use); a link to the shop when it
	can't. The lobby's look picker and the profile's collection both list these.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import SkinSwatch from './SkinSwatch.svelte';
	import Price from './shop/Price.svelte';
	import type { Skin } from '#lib/skins/catalog.js';

	interface Props {
		skin: Skin;
		/** The seat colour pieces are shown in. */
		seat?: number;
		/** The style in use. */
		on?: boolean;
		/** What it takes: 'free', 'owned', a price in coins, or null to say nothing. */
		tag?: 'free' | 'owned' | number | null;
		/** Pick it; without this the card links to `href` (the shop). */
		onpick?: () => void;
		href?: string;
	}
	let { skin, seat = 0, on = false, tag = null, onpick, href }: Props = $props();
</script>

{#snippet body()}
	<SkinSwatch {skin} {seat} class="aspect-[4/3] w-full" />
	<span class="mt-1.5 flex flex-wrap items-center gap-x-1.5 px-0.5">
		<span class="flex-1 font-medium whitespace-nowrap">{skin.name}</span>
		{#if on}
			<Icon name="check" size={16} class="shrink-0 text-ink" />
		{:else if typeof tag === 'number'}
			<Price coins={tag} class="shrink-0 text-sm" />
		{:else if tag}
			<span class="shrink-0 text-xs text-ink-soft">{tag === 'free' ? 'Free' : 'Owned'}</span>
		{/if}
	</span>
{/snippet}

{#if onpick}
	<button class="card" class:on aria-pressed={on} onclick={onpick}>{@render body()}</button>
{:else}
	<a class="card locked" href={href ?? '/store'}>{@render body()}</a>
{/if}

<style>
	.card {
		display: block;
		width: 100%;
		padding: 0.5rem;
		border-radius: 0.5rem;
		border: 2px solid var(--line-strong);
		background: var(--surface);
		text-align: left;
		transition:
			border-color 0.15s,
			box-shadow 0.15s;
	}
	.card:hover {
		border-color: var(--rule);
	}
	.card.on {
		border-color: var(--rule);
		background: var(--ochre-soft);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	.locked :global(.swatch) {
		filter: saturate(0.6);
	}
</style>
