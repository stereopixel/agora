<!--
	A small preview of one skin, drawn with the same custom properties the table uses: a card
	back, a felt, a marker, a stretch of board or a piece; a painted art set shows its preview tile. The picker and the store both use it.
-->
<script lang="ts">
	import Card from './Card.svelte';
	import { skinStyle, type Skin } from '#lib/skins/catalog.js';
	import { artRoot, artVersion } from '#lib/skins/art.js';

	interface Props {
		skin: Skin;
		/** The seat colour pieces are shown in. */
		seat?: number;
		class?: string;
	}
	let { skin, seat = 0, class: klass = '' }: Props = $props();
	const style = $derived(skinStyle(skin));
	const kind = $derived(`${skin.game}:${skin.slot}`);
</script>

<div class="swatch relative overflow-hidden rounded-xl {klass}" {style} aria-hidden="true">
	{#if skin.art}
		<!-- a painted art set: its own preview tile (the art kit writes one per skin) -->
		<img
			class="h-full w-full object-contain p-1"
			src="{artRoot(skin.game, skin.art)}/preview.webp{artVersion(artRoot(skin.game, skin.art))}"
			alt=""
			loading="lazy"
			draggable="false"
		/>
	{:else if kind === 'hearts:cardBack'}
		<div class="grid h-full place-items-center bg-surface-2">
			<Card face={null} class="w-[34%] max-w-12" />
		</div>
	{:else if kind === 'hearts:table'}
		<div class="table-surface h-full"></div>
	{:else if kind === 'quayside:board'}
		<svg viewBox="0 0 40 30" class="block h-full w-full" preserveAspectRatio="xMidYMid slice">
			<rect width="40" height="30" fill="var(--qs-street)" />
			<rect width="40" height="21" fill="var(--qs-pavement)" />
			<rect x="0" y="9" width="40" height="3" fill="var(--qs-street)" />
			<rect x="18" y="0" width="3" height="21" fill="var(--qs-street)" />
			<rect x="3" y="2" width="6" height="5" fill="var(--qs-lot)" />
			<rect x="10" y="2" width="6" height="5" fill="var(--qs-garden)" />
			<rect x="23" y="2" width="13" height="5" fill="var(--qs-plaza)" />
			<rect x="3" y="14" width="13" height="5" fill="var(--qs-lot)" />
			<rect x="23" y="14" width="6" height="5" fill="var(--qs-lot)" />
			<rect x="30" y="14" width="6" height="5" fill="var(--qs-garden-2)" />
			<rect y="21" width="40" height="9" fill="var(--qs-water)" />
			<path d="M0 24.5h40M0 27.5h40" stroke="var(--qs-water-2)" stroke-width="0.6" />
		</svg>
	{:else if kind === 'quayside:marker'}
		<svg viewBox="0 0 40 30" class="block h-full w-full" preserveAspectRatio="xMidYMid slice">
			<rect width="40" height="30" fill="var(--qs-lot)" />
			<circle
				cx="20"
				cy="15"
				r="8"
				fill="var(--seat-{seat % 8})"
				stroke="var(--piece-rim, white)"
				stroke-width="2.4"
			/>
		</svg>
	{/if}
</div>

<style>
	.swatch {
		box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.06);
	}
</style>
