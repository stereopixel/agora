<!-- A player's side of the table, opened from their card: what they hold, and an offer to them. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import PlayerSheet from '#lib/design/table/PlayerSheet.svelte';
	import type { PublicView } from '#lib/engine/emberholm.js';
	import type { TableWatch } from '../watch.svelte.js';
	import type { matFor } from './mat.js';
	import { piecePicFor } from './panel.js';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		watch: TableWatch;
		pub: PublicView;
		mat: ReturnType<typeof matFor>;
		seat: number;
		root: string;
		trade: Trade;
		/** What they are doing beyond taking their turn. */
		status: string | null;
		/** The last thing they did. */
		last: string | null;
		onclose: () => void;
	}
	let { watch, pub, mat, seat, root, trade, status, last, onclose }: Props = $props();
	const you = $derived(seat === watch.me);
	const bot = $derived(watch.isBot(seat));
</script>

{#snippet offerTo()}
	<button
		class="btn-accent h-11 w-full"
		onclick={() => {
			trade.start(seat);
			onclose();
		}}
	>
		<Icon name="swap" size={16} /> Offer {watch.name(seat)} a trade
	</button>
{/snippet}

<Sheet
	bind:open={() => true, (v) => !v && onclose()}
	title={you ? 'You' : watch.name(seat)}
	size="l"
	glass
	footer={trade.canOffer(seat) ? offerTo : undefined}
>
	<PlayerSheet
		{mat}
		name={watch.name(seat)}
		avatar={watch.avatar(seat)}
		{bot}
		online={you || bot || watch.online(seat)}
		{you}
		turn={seat === pub.current && pub.phase !== 'over'}
		{status}
		{last}
		pic={piecePicFor(root, pub, seat)}
	/>
</Sheet>
