<!-- A faction's portrait for the rulebook's pictures, framed in its own seat-free plate. -->
<script lang="ts">
	import type { Faction } from '#lib/engine/briarwood.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { ART, portraitOf } from '../px.js';

	let { faction, size = 64 }: { faction: Faction; size?: number } = $props();
</script>

<span class="portrait" style:--s="{size}px">
	<PixelSprite art={ART} id={portraitOf(faction)} fit={size - 8} box={size - 8} />
</span>

<style>
	.portrait {
		display: grid;
		width: var(--s);
		height: var(--s);
		place-items: center;
		border: 2px solid var(--plate-edge);
		border-radius: 6px;
		background: var(--plate-sunk);
	}
</style>
