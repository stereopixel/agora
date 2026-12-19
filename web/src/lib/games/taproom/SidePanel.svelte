<!-- The rail's panels: the log of what this browser saw and who is at the table. -->
<script lang="ts">
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import PlayersPanel from '../PlayersPanel.svelte';
	import type { GameTable } from '../table.svelte.js';

	interface Props {
		id: string;
		watch: GameTable<PublicView, PrivateView, Action>;
		log: { id: number; text: string }[];
	}
	let { id, watch, log }: Props = $props();
	const pub = $derived(watch.pub);
	const seats = $derived(pub ? pub.players.map((_, s) => s) : []);
</script>

{#if id === 'players'}
	<PlayersPanel {watch} {seats} />
{:else if log.length}
	<ol class="space-y-0.5 text-sm">
		{#each log as e (e.id)}
			<li class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2">{e.text}</li>
		{/each}
	</ol>
{:else}
	<p class="text-sm text-ink-soft">What happens at the table shows up here.</p>
{/if}
