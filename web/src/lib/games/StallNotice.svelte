<!--
	The notice above the prompt bar when someone dropped out or a vote to end the game is on:
	who's missing, how long until the game can be ended without them, and the vote itself.
	Render it only while `watch.notice` is true.
-->
<script lang="ts">
	import { AWAY_END_S, list, type TableWatch } from './watch.svelte.js';

	let { watch }: { watch: TableWatch } = $props();
	const vote = $derived(watch.vote);
	const kick = $derived(watch.kick);
</script>

{#if watch.rs.paused && watch.away.length}
	<p class="flex items-center gap-2 font-medium">
		<span class="size-2 animate-pulse rounded-full bg-warn motion-reduce:animate-none"></span>
		{list(watch.away.map((a) => watch.name(a.seat)))}
		{watch.away.length > 1 ? 'have' : 'has'} lost connection
	</p>
	<p class="mt-0.5 text-ink-soft">
		Too few players are left to go on. The game continues by itself once enough are back, or you can
		leave with the back arrow.
	</p>
{:else if kick && !vote}
	{#if kick.seat === watch.me}
		<p class="flex items-center gap-2 font-medium">
			<span class="size-2 animate-pulse rounded-full bg-danger motion-reduce:animate-none"></span>
			{list(kick.voted.map(watch.name))}
			{kick.voted.length > 1 ? 'want' : 'wants'} you off the table.
		</p>
		<p class="mt-0.5 text-ink-soft tabular-nums">
			{kick.voted.length} of {kick.needed.length} agreed. If everyone does, a bot plays your seat.
		</p>
	{:else}
		<p class="font-medium">
			{list(kick.voted.map(watch.who))}
			{kick.voted.length === 1 && kick.voted[0] !== watch.me ? 'wants' : 'want'} to remove
			{watch.name(kick.seat)} from the table. A bot would play their seat.
		</p>
		<div class="mt-2 flex items-center justify-between gap-3">
			<p class="text-ink-soft tabular-nums">{kick.voted.length} of {kick.needed.length} agreed</p>
			{#if watch.canAgreeKick}
				<button
					class="btn-danger btn-sm h-11"
					disabled={watch.voting}
					onclick={() => watch.castKick(kick.seat)}
				>
					Agree, remove
				</button>
			{/if}
		</div>
	{/if}
{:else if vote && watch.votedOut}
	<p class="flex items-center gap-2 font-medium">
		<span class="size-2 animate-pulse rounded-full bg-danger motion-reduce:animate-none"></span>
		{list(vote.voted.map(watch.name))}
		{vote.voted.length > 1 ? 'think' : 'thinks'} you've gone.
	</p>
	<p class="mt-0.5 text-ink-soft">Make a move to stay in the game.</p>
{:else if vote}
	<p class="font-medium">
		{list(vote.voted.map(watch.who))}
		{vote.voted.length === 1 && vote.voted[0] !== watch.me ? 'wants' : 'want'} to end the game:
		{list(vote.seats.map(watch.name))}
		{vote.seats.length > 1 ? 'are' : 'is'} holding it up.
	</p>
	<div class="mt-2 flex items-center justify-between gap-3">
		<p class="text-ink-soft tabular-nums">{vote.voted.length} of {vote.needed.length} agreed</p>
		{#if watch.canAgree}
			<button
				class="btn-danger btn-sm h-11"
				disabled={watch.voting}
				onclick={() => watch.castVote(vote.seats)}
			>
				Agree, end it
			</button>
		{/if}
	</div>
{:else}
	<p class="flex items-center gap-2 font-medium">
		<span class="size-2 animate-pulse rounded-full bg-warn motion-reduce:animate-none"></span>
		{list(watch.away.map((a) => watch.name(a.seat)))}
		{watch.away.length > 1 ? 'have' : 'has'} lost connection
	</p>
	{#if !watch.blocking.length}
		<p class="mt-0.5 text-ink-soft">The game goes on until it needs them.</p>
	{:else if watch.canEnd}
		<p class="mt-0.5 text-ink-soft">
			The game can't go on without them. Everyone else has to agree to end it.
		</p>
		<button
			class="btn-danger btn-sm mt-2 h-11 w-full"
			disabled={watch.voting}
			onclick={() =>
				watch.castVote(watch.blocking.filter((a) => a.seconds >= AWAY_END_S).map((a) => a.seat))}
		>
			Vote to end the game
		</button>
	{:else}
		<p class="mt-0.5 text-ink-soft tabular-nums">
			Waiting for them to come back. You can vote to end the game in {AWAY_END_S -
				Math.max(...watch.blocking.map((a) => a.seconds))}s.
		</p>
	{/if}
{/if}
