<!--
	A game's look in use: the real table wearing it where that has been photographed; else the chosen painted art set's `preview.webp` with the chosen theme's card and
	bar over it, or each skin's swatch side by side when there is no art set. The Collection page and the lobby's picker show it as
	the player picks.
-->
<script lang="ts">
	import SkinSwatch from './SkinSwatch.svelte';
	import ThemeSample from './ThemeSample.svelte';
	import { artRoot, artVersion } from '#lib/skins/art.js';
	import type { GameId } from '#lib/engine/index.js';
	import { lookPicture } from '#lib/skins/shop.js';
	import { siteNight } from './night.svelte.js';
	import { skinStyle, type Skin } from '#lib/skins/catalog.js';

	interface Props {
		game: GameId;
		/** The chosen skin for each of the game's slots. */
		skins: Skin[];
		/** The seat colour this player's things show in. */
		seat?: number;
		class?: string;
	}
	let { game, skins, seat = 0, class: klass = '' }: Props = $props();
	const style = $derived(skinStyle(...skins));
	const art = $derived(skins.find((s) => s.art));
	const theme = $derived(skins.find((s) => s.slot === 'theme'));
	const shot = $derived(lookPicture(game, skins, siteNight.on));
	const root = $derived(art ? artRoot(art.game, art.art) : '');
</script>

<div
	class="preview relative overflow-hidden rounded-lg border-2 border-rule {klass}"
	{style}
	aria-hidden="true"
>
	{#if shot}
		<img class="size-full object-cover" src={shot} alt="" draggable="false" />
	{:else if art}
		<img
			class="size-full bg-kraft object-contain"
			src="{root}/preview.webp{artVersion(root)}"
			alt=""
			draggable="false"
		/>
		{#if theme}
			<div class="absolute inset-0"><ThemeSample theme={theme.theme} over /></div>
		{/if}
	{:else}
		<div class="grid size-full auto-cols-fr grid-flow-col gap-3 bg-surface-2 p-4">
			{#each skins as s (s.id)}<SkinSwatch skin={s} {seat} class="h-full" />{/each}
		</div>
	{/if}
</div>
