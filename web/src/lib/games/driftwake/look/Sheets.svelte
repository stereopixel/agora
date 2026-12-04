<!-- The sheets that open to look at things. -->
<script lang="ts">
	import type { PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import ReadSheet from '../ReadSheet.svelte';
	import PileSheet from './PileSheet.svelte';
	import ShipSheet from './ShipSheet.svelte';
	import type { Look } from './look.svelte.js';

	interface Props {
		look: Look;
		pub: PublicView;
		priv: PrivateView | null;
		me: number;
		name: (seat: number) => string;
	}
	let { look, pub, priv, me, name }: Props = $props();
</script>

<ReadSheet bind:reading={look.reading} />
<ShipSheet bind:seat={look.ship} {pub} {priv} {me} {name} ondiscards={look.openPile} />
<PileSheet bind:tab={look.pile} {pub} {me} {name} />
