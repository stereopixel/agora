<!-- The rail's panel: the log by whose turn it was. -->
<script lang="ts">
	import TurnLog from '#lib/design/table/TurnLog.svelte';
	import type { Event } from '#lib/engine/marchwall.js';
	import { logEntries, logLine } from './news.js';

	interface Props {
		events: readonly Event[];
		me: number;
		who: (seat: number) => string;
	}
	let { events, me, who }: Props = $props();
</script>

{#if events.length}
	<TurnLog
		events={logEntries(events)}
		name={who}
		line={(e) => (e.type === 'did' ? logLine(e.event, who) : null)}
		heading={(s) => (s === me ? 'Your turn' : `${who(s)}’s turn`)}
	/>
{:else}
	<p class="text-sm text-ink-soft">What happens at the table shows up here.</p>
{/if}
