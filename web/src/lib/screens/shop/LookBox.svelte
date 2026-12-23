<!--
	One look on the counter, sold by showing it: a big picture of the real table wearing it, close-ups
	of its own pieces, switches to see each part alone and the night side, and beside it what you get, the price and
	the two ways on: buy it, or play a practice game in it first.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import LookStage from '#lib/design/shop/LookStage.svelte';
	import Price from '#lib/design/shop/Price.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import { SLOTS } from '#lib/skins/catalog.js';
	import { partName, shopPicture, type ShopItem, type Worn } from '#lib/skins/shop.js';
	import { siteNight } from '#lib/design/night.svelte.js';

	interface Props {
		item: ShopItem;
		owned: boolean;
		/** What a pack saves, in coins. */
		saving?: number;
		/** The picture on the right (every other box). */
		flip?: boolean;
		first?: boolean;
		onOpen: () => void;
		onTry: () => void;
	}
	let { item, owned, saving = 0, flip = false, first = false, onOpen, onTry }: Props = $props();

	let view = $state('table');
	let worn = $state<Worn>('both');
	/** The side shown: the visitor's own until they switch. */
	let picked = $state<boolean | null>(null);
	const night = $derived(picked ?? siteNight.on);
	const pictured = $derived(!!shopPicture(item, 'both', false));
	const parts = $derived(item.skins.length > 1 && !item.pack);
	const hint = (s: ShopItem['skins'][number]) =>
		SLOTS[s.game].find((sl) => sl.id === s.slot)?.hint ?? '';
</script>

<article class="box" class:flip aria-labelledby="look-{item.id}">
	<div class="shot">
		<LookStage {item} {worn} {night} eager={first} bind:view />
		{#if pictured}
			<!-- These dress the whole table, so using one from a close-up goes back to it. -->
			<div class="mt-1 flex flex-wrap items-center justify-between gap-2">
				{#if parts}
					<Segmented
						class="w-full sm:w-auto sm:min-w-80"
						options={[
							{ value: 'both', label: 'Together' },
							{ value: 'tiles', label: 'Tiles only' },
							{ value: 'theme', label: 'Theme only' }
						]}
						bind:value={worn}
						onchange={() => (view = 'table')}
						label="What {item.name} dresses in the picture"
					/>
				{/if}
				<button
					type="button"
					class="btn-secondary max-sm:w-full"
					aria-pressed={night}
					onclick={() => {
						picked = !night;
						view = 'table';
					}}
				>
					<Icon name={night ? 'spark' : 'moon'} size={17} />
					{night ? 'See it by day' : 'See it at night'}
				</button>
			</div>
		{/if}
	</div>

	<div class="flex min-w-0 flex-col">
		<p class="stamp text-link">For {gameInfo(item.game)?.name ?? item.game}</p>
		<h2 id="look-{item.id}" class="mt-1 font-brand text-4xl font-extrabold lg:text-5xl">
			{item.name}
		</h2>
		<p class="mt-3 text-lg leading-relaxed text-ink-soft">{item.blurb}</p>

		<ul class="mt-5 grid gap-3 border-y-2 border-dashed border-line-strong py-4">
			{#each item.skins as s (s.id)}
				<li class="flex gap-2.5">
					<Icon name="check" size={18} class="mt-0.5 text-good" />
					<span class="leading-snug">
						<b>{item.pack ? s.name : `${s.name} ${partName(s).toLowerCase()}`}</b>
						<span class="block text-sm text-ink-soft">{hint(s)}.</span>
					</span>
				</li>
			{/each}
		</ul>

		<div class="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
			{#if owned}
				<span class="stamp rounded border-2 border-rule bg-ochre-soft px-2.5 py-1 text-ink">
					Yours
				</span>
			{:else}
				<Price coins={item.coins} class="text-3xl" />
				{#if saving}<span class="text-sm font-semibold text-good">Saves {saving} coins</span>{/if}
			{/if}
		</div>
		<div class="mt-4 flex flex-wrap gap-2.5">
			{#if owned}
				<a class="btn-primary flex-1" href="/profile?tab=looks&game={item.game}">Wear it</a>
			{:else}
				<button class="btn-accent flex-1" onclick={onOpen}>Get {item.name}</button>
			{/if}
			{#if item.skin}
				<button class="btn-secondary flex-1" onclick={onTry}>Play a practice game in it</button>
			{/if}
		</div>
	</div>
</article>

<style>
	.box {
		display: grid;
		gap: 1.5rem;
		border: 2px solid var(--rule);
		border-radius: 0.75rem;
		background: var(--surface);
		padding: 1rem;
		box-shadow: 6px 6px 0 var(--shadow-ink);
	}
	@media (min-width: 900px) {
		.box {
			grid-template-columns: minmax(0, 1.7fr) minmax(17rem, 1fr);
			align-items: center;
			gap: 2rem;
			padding: 1.25rem 2rem 1.25rem 1.25rem;
		}
		.flip {
			grid-template-columns: minmax(17rem, 1fr) minmax(0, 1.7fr);
			padding: 1.25rem 1.25rem 1.25rem 2rem;
		}
		.flip .shot {
			order: 1;
		}
	}
</style>
