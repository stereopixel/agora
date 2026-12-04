<!--
	The players panel every table shows: why seat codes matter, the seats (`SeatList`), and how
	many of the other people this browser is linked to directly.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import SeatList from './SeatList.svelte';
	import type { TableWatch } from './watch.svelte.js';

	interface Props {
		watch: TableWatch;
		seats: number[];
		/** The game has table talk: offer to hide a player's. */
		chat?: boolean;
	}
	let { watch, seats, chat = false }: Props = $props();

	const others = $derived(watch.rs.players.filter((p) => !watch.isBot(p.seat)).length - 1);
</script>

<p class="text-sm leading-relaxed text-ink-soft">
	Each seat signs its moves with its own key. Read your code out loud: everyone should see the same
	code next to your name. A mismatch means someone else is in that seat.
</p>
<SeatList {watch} {seats} {chat} />
{#if others > 0}
	<p class="mt-4 flex items-center gap-2 text-sm text-ink-soft">
		<Icon name="wifi" size={16} />
		Linked directly to {watch.rs.mesh.length} of {others} other
		{others === 1 ? 'player' : 'players'}{watch.rs.isHost ? ' · you are hosting' : ''}
	</p>
{/if}
