<!--
	Under an offer to anyone: who has said they'd take it. The sender picks one to trade with and
	sees who declined; a taker can back out; everyone else sees how many are in. Shared by every
	game with trading.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import SeatMark from './SeatMark.svelte';

	interface Props {
		/** The offer's sender. */
		from: number;
		takers: number[];
		declined: number[];
		/** How many players could take it (everyone but the sender). */
		others: number;
		me: number;
		name: (seat: number) => string;
		busy?: boolean;
		/** You can't meet what it asks (a reason, shown instead of "I'll take it"). */
		cannot?: string | null;
		ontake?: () => void;
		onchoose?: (seat: number) => void;
		onbackout?: () => void;
		/** Answer with a different offer, to the sender. */
		oncounter?: () => void;
		/** Refuse it: the sender is told. */
		ondecline?: () => void;
	}
	let {
		from,
		takers,
		declined,
		others,
		me,
		name,
		busy = false,
		cannot = null,
		ontake,
		onchoose,
		onbackout,
		oncounter,
		ondecline
	}: Props = $props();

	const mine = $derived(from === me);
	const taken = $derived(takers.includes(me));
	const count = $derived(
		takers.length === 0
			? ''
			: takers.length === 1
				? '1 player wants it'
				: `${takers.length} want it`
	);
</script>

{#if mine}
	{#if takers.length}
		<p class="text-xs font-medium text-ink-soft">Pick who gets it</p>
		<ul class="mt-1.5 flex flex-col gap-1.5">
			{#each takers as s (s)}
				<li class="flex items-center gap-2">
					<SeatMark seat={s} size={11} />
					<span class="min-w-0 flex-1 truncate font-medium">{name(s)}</span>
					<button
						class="btn-accent btn-sm h-11"
						aria-label="Trade with {name(s)}"
						disabled={busy}
						onclick={() => onchoose?.(s)}
					>
						<Icon name="check" size={16} /> Trade
					</button>
				</li>
			{/each}
		</ul>
	{:else if declined.length < others}
		<p class="flex items-center gap-1.5 text-xs text-ink-soft">
			<Icon name="clock" size={14} /> Open to anyone. Waiting for takers.
		</p>
	{:else}
		<p class="text-xs font-semibold text-warn">Nobody wants it.</p>
	{/if}
	{#if declined.length}
		<p class="mt-1 text-xs text-ink-soft">Declined: {declined.map(name).join(', ')}</p>
	{/if}
{:else if taken}
	<div class="flex flex-wrap items-center gap-2">
		<p class="flex flex-1 items-center gap-1.5 text-xs text-ink-soft">
			<Icon name="clock" size={14} /> You're in. {name(from)} is choosing{takers.length > 1
				? ` from ${takers.length}`
				: ''}.
		</p>
		<button class="btn-ghost btn-sm h-11" disabled={busy} onclick={onbackout}>Back out</button>
	</div>
{:else}
	<div class="flex flex-wrap items-center gap-2">
		<button class="btn-accent btn-sm h-11" disabled={busy || !!cannot} onclick={ontake}>
			<Icon name="check" size={16} /> I'll take it
		</button>
		{#if oncounter}
			<button class="btn-secondary btn-sm h-11" disabled={busy} onclick={oncounter}>Counter</button>
		{/if}
		{#if ondecline}
			<button class="btn-ghost btn-sm h-11" disabled={busy} onclick={ondecline}>Decline</button>
		{/if}
		{#if count}<span class="text-xs text-ink-soft">{count}</span>{/if}
		{#if cannot}<p class="w-full text-xs text-ink-soft">{cannot}</p>{/if}
	</div>
{/if}
