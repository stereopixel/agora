<!-- Quayside's offers on the shared card (`design/table/OfferFold`): lots, tiles and money. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Fold from '#lib/design/table/OfferFold.svelte';
	import { offerFace } from '#lib/design/table/offer-face.js';
	import type { Offer, PublicView } from '#lib/engine/quayside.js';
	import OfferItems from './OfferItems.svelte';

	type Shared = Omit<ComponentProps<typeof Fold>, 'offer' | 'face' | 'items' | 'others'>;
	let { offer, pub, ...rest }: Shared & { offer: Offer; pub: PublicView } = $props();
</script>

<Fold {offer} {...rest} face={offerFace(offer, rest.me, rest.who)} others={pub.money.length - 1}>
	{#snippet items(side, short)}<OfferItems bundle={offer[side]} {pub} {short} />{/snippet}
</Fold>
