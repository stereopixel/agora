<!--
	Every open offer, folded to what it moves with one open to answer (`design/table/OfferFold`),
	then your turned-down ones. The trade panel lists them on a wide table; a phone has them in its
	Offers tab.
-->
<script lang="ts">
	import OfferFold from '#lib/design/table/OfferFold.svelte';
	import RefusedOffer from '#lib/design/table/RefusedOffer.svelte';
	import { offerFace } from '#lib/design/table/offer-face.js';
	import type { Action, Offer } from '#lib/engine/emberholm.js';
	import type { Offers } from '../offers.svelte.js';
	import OfferGoods from './OfferGoods.svelte';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		offers: Offers<Offer>;
		trade: Trade;
		me: number;
		players: number;
		who: (seat: number) => string;
		busy: boolean;
		dense: boolean;
		send: (a: Action) => void;
		/** An offer pointed at (null: none): its cards are lit in your hand. */
		onpoint: (o: Offer | null) => void;
		/** Said when there are none. */
		empty: string;
	}
	let { offers, trade, me, players, who, busy, dense, send, onpoint, empty }: Props = $props();
</script>

<div class="flex flex-col gap-2">
	{#each offers.listed as o (o.id)}
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="contents"
			onpointerenter={() => onpoint(o)}
			onpointerleave={() => onpoint(null)}
			onfocusin={() => onpoint(o)}
			onfocusout={() => onpoint(null)}
		>
			<OfferFold
				offer={o}
				face={offerFace(o, me, who)}
				others={players - 1}
				{me}
				{who}
				open={o.id === offers.open?.id}
				ontoggle={() => offers.toggle(o)}
				{dense}
				oneline
				waiting={offers.waitingOn.has(o.id)}
				{busy}
				valid={o.to !== me || !trade.cannot(o)}
				cannot={trade.cannot(o)}
				onaccept={() => trade.accept(o)}
				oncounter={() => trade.counter(o)}
				ondecline={() => send({ type: 'decline', id: o.id })}
				onbackout={() => send({ type: 'decline', id: o.id })}
				onwithdraw={() => send({ type: 'withdraw', id: o.id })}
				onchoose={(seat) => send({ type: 'choose', id: o.id, seat })}
			>
				{#snippet items(side)}<OfferGoods counts={side === 'give' ? o.gives : o.want} />{/snippet}
			</OfferFold>
		</div>
	{/each}
	{#each trade.refused as o (o.id)}
		<RefusedOffer
			id={o.id}
			by={o.to}
			{who}
			{busy}
			onagain={() => trade.again(o)}
			ondismiss={() => trade.dismiss(o.id)}
		>
			<OfferFold offer={o} face={offerFace(o, me, who)} others={players - 1} {me} {who} settled>
				{#snippet items(side)}<OfferGoods counts={side === 'give' ? o.gives : o.want} />{/snippet}
			</OfferFold>
		</RefusedOffer>
	{/each}
	{#if !offers.held}<p class="text-sm text-ink-soft">{empty}</p>{/if}
</div>
