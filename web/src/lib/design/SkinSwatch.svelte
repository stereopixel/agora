<!--
	A small preview of one skin: its painted art set's `preview.webp`, or a theme's sample by day and
	by night. The picker, collection and store all use it.
-->
<script lang="ts">
	import ThemeSample from './ThemeSample.svelte';
	import { skinStyle, type Skin } from '#lib/skins/catalog.js';
	import { artRoot, artVersion } from '#lib/skins/art.js';

	interface Props {
		skin: Skin;
		/** The seat colour pieces are shown in. */
		seat?: number;
		class?: string;
	}
	let { skin, class: klass = '' }: Props = $props();
	const style = $derived(skinStyle(skin));
	const root = $derived(skin.art ? artRoot(skin.game, skin.art) : '');
</script>

<div class="swatch relative overflow-hidden rounded-xl {klass}" {style} aria-hidden="true">
	{#if skin.slot === 'theme'}
		<ThemeSample theme={skin.theme} both />
	{:else if skin.art}
		<img
			class="h-full w-full object-contain p-1"
			src="{root}/preview.webp{artVersion(root)}"
			alt=""
			loading="lazy"
			draggable="false"
		/>
	{/if}
</div>

<style>
	.swatch {
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.06);
	}
</style>
