<!--
	Who sits where, the same in every game: each seat's key code (read yours out loud: everyone
	should see the same one), and what you can do about another player — vote them off the table
	(everyone else has to agree; a bot takes the seat) or, where there's table talk, hide theirs.
	Hiding someone's talk hides their motto too.
-->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import type { TableWatch } from './watch.svelte.js';

	interface Props {
		watch: TableWatch;
		seats: number[];
		/** The game has table talk: offer to hide a player's. */
		chat?: boolean;
	}
	let { watch, seats, chat = false }: Props = $props();

	/** The seat whose "remove" is waiting for a second tap. */
	let confirming = $state<number | null>(null);
</script>

<ul class="mt-2 space-y-1">
	{#each seats as s (s)}
		{@const voted = watch.kick?.seat === s && watch.kick.voted.includes(watch.me)}
		{@const shown = watch.isBot(s) ? undefined : watch.player(s)?.profile}
		{@const motto =
			shown?.motto && s !== watch.me && !watch.isMuted(s) && !prefs.hideMottos ? shown.motto : ''}
		<li class="px-2 py-1 text-sm">
			<div class="flex min-h-9 items-center gap-2">
				<SeatMark seat={s} size={11} />
				{#if watch.avatar(s)}
					<Avatar code={watch.avatar(s)} name={watch.name(s)} size={28} />
				{/if}
				<span class="min-w-0 flex-1">
					<span class="block truncate">
						{watch.who(s)}{#if watch.isBot(s)}<span class="text-ink-soft">&nbsp;· bot</span>{/if}
					</span>
					{#if shown?.title || motto}
						<span class="block truncate text-xs text-ink-soft">
							{[shown?.title, motto && `“${motto}”`].filter(Boolean).join(' · ')}
						</span>
					{/if}
				</span>
				<code class="font-mono text-xs tracking-wide">{watch.snap?.fingerprints[s] ?? '…'}</code>
			</div>
			{#if s !== watch.me && (watch.canKick(s) || (chat && !watch.isBot(s)))}
				<div class="flex flex-wrap justify-end gap-1">
					{#if chat && !watch.isBot(s)}
						<button class="btn-ghost btn-sm h-11" onclick={() => watch.toggleMute(s)}>
							{watch.isMuted(s) ? 'Show their talk' : 'Hide their talk'}
						</button>
					{/if}
					{#if watch.canKick(s)}
						{#if voted}
							<span class="flex h-11 items-center px-2 text-ink-soft">You voted to remove</span>
						{:else if confirming === s}
							<button class="btn-ghost btn-sm h-11" onclick={() => (confirming = null)}>
								Cancel
							</button>
							<button
								class="btn-danger btn-sm h-11"
								disabled={watch.voting}
								onclick={() => {
									confirming = null;
									void watch.castKick(s);
								}}
							>
								Vote to remove
							</button>
						{:else}
							<button
								class="btn-ghost btn-sm h-11"
								aria-label="Remove {watch.name(s)}…"
								onclick={() => (confirming = s)}
							>
								<Icon name="close" size={15} /> Remove…
							</button>
						{/if}
					{/if}
				</div>
			{/if}
		</li>
	{/each}
</ul>
{#if seats.some((s) => watch.canKick(s))}
	<p class="mt-2 text-xs leading-relaxed text-ink-soft">
		Removing someone takes everyone else's vote. A bot plays their seat, and the game goes on.
	</p>
{/if}
