<!--
	One tile on its own: a flat square (the rulebook's tile list, its crest), or `standing`, with its
	walls, houses and trees rising above it (the rulebook's pictures). `follower` stands one of a
	seat's followers on it.
-->
<script lang="ts">
	import TileArt from './TileArt.svelte';
	import { followerHref } from './px.js';
	import { useArt } from '#lib/skins/art.js';

	interface Props {
		layout: number;
		size?: string;
		standing?: boolean;
		/** A seat whose follower stands in the middle of the tile. */
		follower?: number;
	}
	let { layout, size = '3.5rem', standing = false, follower }: Props = $props();
	const art = useArt('marchwall');
</script>

{#if standing}
	<svg class="standing" style:--s={size} viewBox="-7 -50 114 157" aria-hidden="true">
		<TileArt {layout} rot={0} bleed={0} />
		{#if follower !== undefined}
			<image href={followerHref(art(), follower)} x="38" y="22" width="24" height="38" />
		{/if}
	</svg>
{:else}
	<svg class="thumb" style:--s={size} viewBox="0 0 100 100" aria-hidden="true">
		<TileArt {layout} rot={0} bleed={0} />
	</svg>
{/if}

<style>
	.thumb {
		display: block;
		width: var(--s);
		height: var(--s);
		overflow: hidden;
		border: 2px solid var(--plate-edge);
		border-radius: 4px;
	}
	.standing {
		display: block;
		height: var(--s);
		width: auto;
		aspect-ratio: 114 / 157;
		overflow: visible;
		filter: drop-shadow(0 4px 5px rgb(0 0 0 / 0.35));
	}
</style>
