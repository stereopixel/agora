<!-- The table's panels: the log by Mission Leader's turn, your ship parts and objectives, the players. -->
<script lang="ts">
	import TurnLog from '#lib/design/table/TurnLog.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import PlayersPanel from '../PlayersPanel.svelte';
	import type { GameTable } from '../table.svelte.js';
	import { eventText } from './eventText.logic.js';
	import YourPanel from './YourPanel.svelte';

	interface Props {
		id: string;
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView | null;
		priv: PrivateView | null;
		me: number;
	}
	let { id, watch, pub, priv, me }: Props = $props();
	const name = (s: number) => watch.name(s);
</script>

{#if id === 'players'}
	<PlayersPanel {watch} seats={pub?.players.map((_, s) => s) ?? [0]} />
{:else if id === 'yours'}
	<YourPanel mine={pub?.players[me]} {priv} compact={false} />
{:else if pub?.events.length}
	<TurnLog
		events={pub.events}
		{name}
		line={(e) => eventText(e, me, name)}
		heading={(s) =>
			s === me ? 'Your turn as Mission Leader' : `${name(s)}’s turn as Mission Leader`}
	/>
{:else}
	<p class="text-sm text-ink-soft">What happens at the table shows up here.</p>
{/if}
