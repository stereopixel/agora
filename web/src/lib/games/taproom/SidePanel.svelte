<!-- The rail's panels: the log of what this browser saw, the standings so far and who is at the table. -->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import PlayersPanel from '../PlayersPanel.svelte';
	import type { GameTable } from '../table.svelte.js';

	interface Props {
		id: string;
		watch: GameTable<PublicView, PrivateView, Action>;
		log: { id: number; text: string }[];
		me: number;
	}
	let { id, watch, log, me }: Props = $props();
	const { name, avatar, isBot, online } = $derived(watch);
	const pub = $derived(watch.pub);
	const seats = $derived(pub ? pub.players.map((_, s) => s) : []);
</script>

{#if id === 'scores'}
	<ol class="space-y-1">
		{#each seats as s (s)}
			{@const p = pub?.players[s]}
			<li class="flex items-center gap-3 rounded-xl px-2 py-2 {s === me ? 'bg-surface-2' : ''}">
				<SeatChip
					seat={s}
					name={name(s)}
					avatar={avatar(s)}
					size="sm"
					bot={isBot(s)}
					online={isBot(s) || online(s) || s === me}
				/>
				<span class="min-w-0 flex-1 truncate text-sm font-medium">
					{name(s)}{#if s === me}<span class="text-ink-soft">&nbsp;(you)</span>{/if}
				</span>
				<span class="text-sm text-ink-soft tabular-nums">Monastery {p?.monastery ?? 0}</span>
				<span class="w-10 text-right text-lg font-semibold tabular-nums">{p?.score ?? '·'}</span>
			</li>
		{/each}
	</ol>
	<p class="mt-3 px-2 text-sm text-ink-soft">
		Points are counted after the eighth evening: every card in your deck and discard.
	</p>
{:else if id === 'players'}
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
