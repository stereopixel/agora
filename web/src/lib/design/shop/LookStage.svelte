<!--
	A look to walk round: one big picture, and under it a button for each thing to look at: the whole
	table wearing it, then the game's own close-ups (`skins/closeups.ts`), each a small picture of
	itself. The shop's boxes and the item sheet use it. `view` is what's shown ('table' or a
	close-up's id): switching parts or night outside it goes back to the table.
-->
<script lang="ts">
	import CloseUpArt from './CloseUpArt.svelte';
	import LookShot from './LookShot.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import { closeUpsOf } from '#lib/skins/closeups.js';
	import type { ShopItem, Worn } from '#lib/skins/shop.js';

	interface Props {
		item: ShopItem;
		worn?: Worn;
		night?: boolean;
		eager?: boolean;
		view?: string;
	}
	let {
		item,
		worn = 'both',
		night = false,
		eager = false,
		view = $bindable('table')
	}: Props = $props();

	const art = $derived(item.skins.find((s) => s.art)?.art);
	const small = $derived(art ? closeUpsOf(item.game, art) : []);
	const big = $derived(
		art && view !== 'table'
			? closeUpsOf(item.game, art, true).find((c) => c.id === view)
			: undefined
	);
</script>

<div class="overflow-hidden rounded-lg border-2 border-rule">
	{#if big}
		<CloseUpArt
			scene={big}
			alt="{big.label} in {item.name}, for {gameInfo(item.game)?.name}: {big.says}"
		/>
	{:else}
		<LookShot {item} {worn} {night} {eager} />
	{/if}
</div>
{#if small.length}
	<div class="mt-2.5 grid grid-cols-4 gap-2" role="group" aria-label="Look closer at {item.name}">
		<button class="view" aria-pressed={!big} onclick={() => (view = 'table')}>
			<LookShot {item} {worn} {night} />
			<span>Table</span>
		</button>
		{#each small as c (c.id)}
			<button class="view" aria-pressed={big?.id === c.id} onclick={() => (view = c.id)}>
				<CloseUpArt scene={c} />
				<span>{c.label}</span>
			</button>
		{/each}
	</div>
	<p class="mt-2 min-h-10 text-sm leading-snug text-ink-soft" aria-live="polite">
		{big?.says ?? 'The whole table, as everyone at it will see it.'}
	</p>
{/if}

<style>
	.view {
		overflow: hidden;
		border: 2px solid var(--line-strong);
		border-radius: 0.5rem;
		background: var(--surface);
		cursor: pointer;
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.15;
	}
	.view span {
		display: grid;
		min-height: 1.75rem;
		place-items: center;
		padding: 0.2rem 0.25rem;
	}
	@media (max-width: 480px) {
		.view {
			font-size: 0.7rem;
		}
	}
	.view:hover {
		border-color: var(--rule);
	}
	.view[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.view:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
</style>
