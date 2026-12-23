<!--
	One offer with its answers, the same wherever it shows. Pointing at it lights what it moves on the
	board and the cards (`lights.ts`).
-->
<script lang="ts">
	import type { Action, Offer, PublicView } from '#lib/engine/quayside.js';
	import type { Spotlight } from '#lib/design/table/spotlight.svelte.js';
	import type { Offers } from '../offers.svelte.js';
	import type { TableWatch } from '../watch.svelte.js';
	import { offerLights } from './lights.js';
	import OfferFold from './OfferFold.svelte';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		offer: Offer;
		pub: PublicView;
		watch: TableWatch;
		trade: Trade;
		offers: Offers<Offer>;
		spot: Spotlight;
		wide: boolean;
		/** In a list: whether it is the open one. Null: always open. */
		fold: { open: boolean; ontoggle: () => void } | null;
		send: (action: Action) => unknown;
	}
	let { offer, pub, watch, trade, offers, spot, wide, fold, send }: Props = $props();
	const { me, who } = $derived(watch);
	const point = () => spot.hover(offerLights(offer, me));
	const away = () => spot.hover(null);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="contents"
	onpointerenter={point}
	onpointerleave={away}
	onfocusin={point}
	onfocusout={away}
>
	<OfferFold
		{offer}
		{pub}
		{me}
		{who}
		open={fold?.open ?? true}
		ontoggle={fold?.ontoggle}
		dense={wide}
		waiting={offers.waitingOn.has(offer.id)}
		busy={watch.rs.busy}
		valid={trade.valid(offer)}
		cannot={trade.cannot(offer)}
		onaccept={() => trade.accept(offer)}
		ondecline={() => send({ type: 'decline', id: offer.id })}
		oncounter={() => trade.counter(offer)}
		onwithdraw={() => send({ type: 'withdraw', id: offer.id })}
		onchoose={(seat) => send({ type: 'choose', id: offer.id, seat })}
		onbackout={() => send({ type: 'decline', id: offer.id })}
	/>
</div>
