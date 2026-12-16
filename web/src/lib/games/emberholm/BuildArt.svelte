<!--
	The picture on a build tile: your painted piece in your seat colour (`paint.ts`): a road,
	settlement, city or (Tidewild) ship, the ship again for sailing one, or the painted card back for
	a development card.
-->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';

	let { id, seat }: { id: string; seat: number } = $props();
	const artRoot = useArt('emberholm');
	const src = $derived(
		id === 'road' || id === 'settlement' || id === 'city'
			? paint.piece(artRoot(), id, seat)
			: id === 'ship' || id === 'sail'
				? paint.piece(artRoot(), 'ship', seat)
				: id === 'card'
					? paint.card(artRoot(), 'back')
					: null
	);
</script>

{#if src}
	<img class="piece" class:card={id === 'card'} class:road={id === 'road'} {src} alt="" />
{/if}

<style>
	.piece {
		width: 34px;
		height: 34px;
		object-fit: contain;
		flex: none;
	}
	.road {
		transform: rotate(-30deg);
	}
	.card {
		width: 24px;
		border-radius: 3px;
	}
</style>
