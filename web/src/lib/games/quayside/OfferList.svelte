<!-- Every offer folded to what it moves, the open one with its answers, then those turned down. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Offer, PublicView } from '#lib/engine/quayside.js';
	import type { Offers } from '../offers.svelte.js';
	import type { TableWatch } from '../watch.svelte.js';
	import RefusedOffer from './RefusedOffer.svelte';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		pub: PublicView;
		watch: TableWatch;
		trade: Trade;
		offers: Offers<Offer>;
		card: Snippet<[Offer, { open: boolean; ontoggle: () => void }]>;
	}
	let { pub, watch, trade, offers, card }: Props = $props();
</script>

<div class="flex flex-col gap-2">
	{#each offers.listed as o (o.id)}
		{@render card(o, { open: o.id === offers.open?.id, ontoggle: () => offers.toggle(o) })}
	{/each}
	{#each trade.refused as r (r.offer.id)}
		<RefusedOffer
			offer={r.offer}
			{pub}
			me={watch.me}
			who={watch.who}
			busy={watch.rs.busy}
			onagain={() => trade.again(r.offer)}
			ondismiss={() => trade.dismiss(r.offer.id)}
		/>
	{/each}
	{#if !offers.held}
		<p class="text-sm text-ink-soft">
			{pub.phase === 'trading'
				? 'No offers yet. Make one from the bar, with Offer by a player, or by tapping a lot.'
				: 'Offers are made while trading.'}
		</p>
	{/if}
</div>
