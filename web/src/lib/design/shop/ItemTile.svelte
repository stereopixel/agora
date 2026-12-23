<!--
	A look as a small box on the shelf: its picture, its name and game, and its price (or that it's
	yours). The whole box is one button. The shop's further looks and the home page use it.
-->
<script lang="ts">
	import LookShot from './LookShot.svelte';
	import Price from './Price.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import type { ShopItem } from '#lib/skins/shop.js';

	interface Props {
		item: ShopItem;
		owned?: boolean;
		onclick: () => void;
	}
	let { item, owned = false, onclick }: Props = $props();
</script>

<button
	class="box-lift flex w-full flex-col overflow-hidden rounded-xl border-2 border-rule bg-surface text-left focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent"
	{onclick}
>
	<LookShot {item} class="border-b-2 border-rule" />
	<span class="flex w-full items-end justify-between gap-3 p-4">
		<span class="min-w-0">
			<span class="stamp block text-link">For {gameInfo(item.game)?.name ?? item.game}</span>
			<span class="block font-brand text-xl font-extrabold">{item.name}</span>
			<span class="block text-sm text-ink-soft">{item.what}</span>
		</span>
		{#if owned}<span class="stamp text-good">Yours</span>
		{:else}<Price coins={item.coins} class="text-lg" />{/if}
	</span>
</button>
