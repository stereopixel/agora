<!--
	A player's side of the table, opened from their card: their tiles, the offers between you, and
	what you can do about them (show their lots on the map, make them an offer).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import PlayerSheet from '#lib/design/table/PlayerSheet.svelte';
	import type { Offer, PublicView } from '#lib/engine/quayside.js';
	import type { TableWatch } from '../watch.svelte.js';
	import type { matFor } from './mat.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		pub: PublicView;
		watch: TableWatch;
		mat: ReturnType<typeof matFor>;
		seat: number;
		status: string | null;
		/** The offers between you two. */
		offers: Offer[];
		card: Snippet<[Offer, null]>;
		/** Their lots are lit on the map. */
		showing: boolean;
		onshow: (seat: number) => void;
		/** Null when you can't trade with them now. */
		onoffer: ((seat: number) => void) | null;
		onclose: () => void;
	}
	let { pub, watch, mat, seat, status, offers, card, showing, onshow, onoffer, onclose }: Props =
		$props();
	const bot = $derived(watch.isBot(seat));
</script>

<Sheet bind:open={() => true, (v) => !v && onclose()} title={watch.name(seat)} size="l" glass>
	<PlayerSheet
		{mat}
		name={watch.name(seat)}
		avatar={watch.avatar(seat)}
		{bot}
		online={bot || watch.online(seat)}
		{status}
		contentsLabel="Tiles"
	>
		{#snippet contents()}
			{#if pub.tiles[seat]?.length}
				<span class="flex flex-wrap gap-1" aria-label="{watch.who(seat)}'s tiles">
					{#each pub.tiles[seat] as t (t.card)}
						{#if t.trade !== null}<TradeTile trade={t.trade} size="sm" />{/if}
					{/each}
				</span>
			{/if}
		{/snippet}
		{#each offers as o (o.id)}{@render card(o, null)}{/each}
	</PlayerSheet>
	<div class="mt-3 flex gap-2">
		<button
			class="btn-ghost h-11 flex-1 justify-center"
			onclick={() => {
				onshow(seat);
				onclose();
			}}
		>
			{showing ? 'Clear highlight' : 'Show on map'}
		</button>
		{#if onoffer}
			<button
				class="btn-accent h-11 flex-1 justify-center"
				data-tut="offer-to:{seat}"
				onclick={() => {
					onoffer(seat);
					onclose();
				}}
			>
				<Icon name="swap" size={16} /> Offer
			</button>
		{/if}
	</div>
</Sheet>
