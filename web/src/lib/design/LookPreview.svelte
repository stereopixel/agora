<!--
	A game's look in use: a corner of its table dressed with the chosen skins, drawn with the same
	custom properties the real table reads (card backs and felt, markers on the town, pieces on
	the island). A painted art set shows its own preview, and a game with no drawn corner shows its
	skins side by side. The Looks page and the lobby's picker show it as the player picks.
-->
<script lang="ts">
	import Card from './Card.svelte';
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
	let { game, skins, seat = 0, class: klass = '' }: Props = $props();
	const style = $derived(skinStyle(...skins));
	const art = $derived(skins.find((s) => s.art));
	const drawn = $derived(game === 'hearts' || game === 'quayside');
</script>

<div class="preview relative overflow-hidden rounded-2xl {klass}" {style} aria-hidden="true">
	{#if art}
		<img
			class="size-full bg-night object-contain"
			src="{artRoot(art.game, art.art)}/preview.webp{artVersion(artRoot(art.game, art.art))}"
			alt=""
			draggable="false"
		/>
	{:else if !drawn}
		<div class="grid size-full auto-cols-fr grid-flow-col gap-3 bg-surface-2 p-4">
			{#each skins as s (s.id)}<SkinSwatch skin={s} {seat} class="h-full" />{/each}
		</div>
	{:else if game === 'hearts'}
		<div class="table-surface relative h-full w-full">
			<!-- the others' hands, face down in this seat's backs -->
			<div class="absolute top-[8%] left-1/2 flex -translate-x-1/2">
				{#each [0, 1, 2, 3, 4] as i (i)}
					<Card face={null} class="-ml-[4%] w-[11%] min-w-10 first:ml-0" />
				{/each}
			</div>
			<div class="absolute top-[36%] left-1/2 flex -translate-x-1/2 gap-3">
				<Card face={{ suit: 'clubs', rank: 10 }} class="w-[14%] min-w-12 -rotate-6" />
				<Card face={{ suit: 'hearts', rank: 12 }} class="w-[14%] min-w-12 rotate-3" />
			</div>
			<div class="absolute -bottom-[3%] left-1/2 flex -translate-x-1/2">
				{#each [{ suit: 'spades', rank: 14 }, { suit: 'hearts', rank: 9 }, { suit: 'diamonds', rank: 11 }, { suit: 'clubs', rank: 5 }] as f, i (i)}
					<Card
						face={f as { suit: 'spades' | 'hearts' | 'diamonds' | 'clubs'; rank: number }}
						class="-ml-[6%] w-[16%] min-w-14 first:ml-0"
					/>
				{/each}
			</div>
		</div>
	{:else}
		<svg viewBox="0 0 120 80" class="block size-full" preserveAspectRatio="xMidYMid slice">
			<rect width="120" height="80" fill="var(--qs-street)" />
			<rect width="120" height="58" fill="var(--qs-pavement)" />
			<rect x="0" y="26" width="120" height="5" fill="var(--qs-street)" />
			<rect x="56" y="0" width="5" height="58" fill="var(--qs-street)" />
			{#each [0, 1, 2, 3] as i (i)}
				<rect
					x={6 + i * 12}
					y="6"
					width="11"
					height="17"
					fill="var(--qs-lot)"
					stroke="var(--qs-lot-edge)"
					stroke-width="0.6"
				/>
				<rect
					x={6 + i * 12}
					y="34"
					width="11"
					height="17"
					fill={i === 2 ? 'var(--qs-garden)' : 'var(--qs-lot)'}
					stroke="var(--qs-lot-edge)"
					stroke-width="0.6"
				/>
			{/each}
			<rect x="65" y="6" width="49" height="17" fill="var(--qs-plaza)" />
			<circle cx="89.5" cy="14.5" r="5" fill="var(--qs-garden-2)" />
			{#each [0, 1, 2, 3] as i (i)}
				<rect
					x={65 + i * 12}
					y="34"
					width="11"
					height="17"
					fill="var(--qs-lot)"
					stroke="var(--qs-lot-edge)"
					stroke-width="0.6"
				/>
			{/each}
			<!-- shops and this player's markers -->
			<rect x="7.5" y="7.5" width="8" height="8" rx="1" fill="var(--trade-2)" />
			<rect x="19.5" y="7.5" width="8" height="8" rx="1" fill="var(--trade-2)" />
			<rect x="66.5" y="35.5" width="8" height="8" rx="1" fill="var(--trade-9)" />
			{#each [[11.5, 19], [23.5, 19], [35.5, 14.5], [70.5, 47], [82.5, 42.5]] as [x, y], i (i)}
				<circle
					cx={x}
					cy={y}
					r="3.6"
					fill="var(--seat-{seat % 8})"
					stroke="var(--piece-rim, white)"
					stroke-width="1.3"
				/>
			{/each}
			<rect y="58" width="120" height="22" fill="var(--qs-water)" />
			<path d="M0 64h120M0 70h120M0 76h120" stroke="var(--qs-water-2)" stroke-width="0.7" />
		</svg>
	{/if}
</div>

<style>
	.preview {
		box-shadow: var(--shadow-float);
	}
</style>
