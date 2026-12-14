<!-- One tile on its own, as a square picture (the rulebook's tiles, its crest). -->
<script lang="ts">
	import TileArt from './TileArt.svelte';

	let { layout, size = '3.5rem' }: { layout: number; size?: string } = $props();
</script>

<svg class="thumb" style:--s={size} viewBox="0 0 100 100" aria-hidden="true">
	<TileArt {layout} rot={0} bleed={0} />
</svg>

<style>
	.thumb {
		display: block;
		width: var(--s);
		height: var(--s);
		overflow: hidden;
		border: 2px solid var(--plate-edge);
		border-radius: 4px;
	}
</style>
