<!-- One of your Quayside offers someone turned down (`design/table/RefusedOffer`). -->
<script lang="ts">
	import Refused from '#lib/design/table/RefusedOffer.svelte';
	import type { Offer, PublicView } from '#lib/engine/quayside.js';
	import OfferFold from './OfferFold.svelte';

	interface Props {
		offer: Offer;
		pub: PublicView;
		me: number;
		who: (seat: number) => string;
		busy?: boolean;
		onagain: () => void;
		ondismiss: () => void;
	}
	let { offer, pub, me, who, busy = false, onagain, ondismiss }: Props = $props();
</script>

<Refused id={offer.id} by={offer.to} {who} {busy} {onagain} {ondismiss}>
	<OfferFold {offer} {pub} {me} {who} settled />
</Refused>
