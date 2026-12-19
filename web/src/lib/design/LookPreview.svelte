<!--
	A game's look in use: shows the chosen painted art set's `preview.webp`, or each skin's swatch
	side by side when there is no art set. The Collection page and the lobby's picker show it as
	the player picks.
-->
<script lang="ts">
	import SkinSwatch from './SkinSwatch.svelte';
	import { artRoot, artVersion } from '#lib/skins/art.js';
	import type { GameId } from '#lib/engine/index.js';
	import { skinStyle, type Skin } from '#lib/skins/catalog.js';

	interface Props {
		game: GameId;
		/** The chosen skin for each of the game's slots. */
		skins: Skin[];
		/** The seat colour this player's things show in. */
		seat?: number;
		class?: string;
	}
	let { skins, seat = 0, class: klass = '' }: Props = $props();
	const style = $derived(skinStyle(...skins));
	const art = $derived(skins.find((s) => s.art));
	const root = $derived(art ? artRoot(art.game, art.art) : '');
</script>

<div class="preview relative overflow-hidden rounded-2xl {klass}" {style} aria-hidden="true">
	{#if art}
		<img
			class="size-full bg-night object-contain"
			src="{root}/preview.webp{artVersion(root)}"
			alt=""
			draggable="false"
		/>
	{:else}
		<div class="grid size-full auto-cols-fr grid-flow-col gap-3 bg-surface-2 p-4">
			{#each skins as s (s.id)}<SkinSwatch skin={s} {seat} class="h-full" />{/each}
		</div>
	{/if}
</div>

<style>
	.preview {
		box-shadow: var(--shadow-float);
	}
</style>
