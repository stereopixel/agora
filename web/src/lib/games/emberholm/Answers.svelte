<!--
	What you can answer in the bar now, the first that applies: a guard's moves, whom to rob, a pick
	to cancel, a spot to confirm, the roll, a discard, or your turn's trade, bank and end.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import { ZERO, total, type Action, type PublicView } from '#lib/engine/emberholm.js';
	import type { AshUi } from './ashfleet/controller.svelte.js';
	import GuardActs from './ashfleet/GuardActs.svelte';
	import type { AshCtx } from './ashfleet/reasons.js';
	import type { Hand } from './hand.svelte.js';
	import type { Moves } from './moves.svelte.js';
	import type { TideUi } from './tidewild/controller.svelte.js';
	import type { Trade } from './trade.svelte.js';
	import type { Tutor } from './tutor.svelte.js';

	interface Props {
		pub: PublicView | null;
		moves: Moves;
		ashUi: AshUi;
		tideUi: TideUi;
		held: Hand;
		trade: Trade;
		tutor: Tutor;
		/** What your tapped guard may do, or null with none tapped. */
		guard: AshCtx | null;
		can: (type: Action['type']) => boolean;
		myTurn: boolean;
		busy: boolean;
		/** Something can still be paid for: ending the turn isn't the obvious next move. */
		affordable: boolean;
		/** The results are put aside: back to them. */
		onresults: (() => void) | null;
		name: (seat: number) => string;
		send: (a: Action) => unknown;
	}
	let {
		pub,
		moves,
		ashUi,
		tideUi,
		held,
		trade,
		tutor,
		guard,
		can,
		myTurn,
		busy,
		affordable,
		onresults,
		name,
		send
	}: Props = $props();
</script>

{#snippet tradeButton(to: number | null)}
	<button
		class="btn-secondary h-11 min-w-11 justify-center px-3"
		data-tut="act:trade"
		aria-label={to === null ? 'Trade' : `Offer ${name(to)} a trade`}
		disabled={busy}
		onclick={() =>
			tutor.guard('trade', true, () => (trade.open ? trade.cancel() : trade.start(to)), true)}
	>
		<Icon name="swap" size={16} /><span class="@max-md:sr-only">
			{to === null ? 'Trade' : 'Offer a trade'}
		</span>
	</button>
{/snippet}

{#if guard && ashUi.picked !== null}
	<GuardActs ui={ashUi} ctx={guard} corner={ashUi.picked} />
	<PromptAction label="Cancel" quiet onclick={() => (ashUi.picked = null)} />
{:else if moves.robberHex !== null}
	{@const hex = moves.robberHex}
	{#each moves.victimsAt(hex) as v (v)}
		<button
			class="btn-secondary h-11"
			disabled={busy}
			onclick={() => {
				moves.robberHex = null;
				void send(moves.thief(hex, v));
			}}
		>
			<SeatMark seat={v} size={12} />{name(v)}
			<span class="num text-ink-soft">{pub?.players[v].cards ?? 0}</span>
		</button>
	{/each}
	<PromptAction label="Another hex" quiet onclick={() => (moves.robberHex = null)} />
{:else if ashUi.target && myTurn}
	{#if ashUi.target.kind === 'card' && ashUi.target.use === 'armourer' && ashUi.target.picks.length}
		{@const t = ashUi.target}
		<PromptAction
			label="Done"
			disabled={busy}
			onclick={() => ashUi.useCard(t.card, 'armourer', t.picks)}
		/>
	{:else}
		<PromptAction label="Cancel" quiet onclick={() => ashUi.clear()} />
	{/if}
{:else if tideUi.target && myTurn}
	<PromptAction label="Cancel" quiet onclick={() => tideUi.clear()} />
{:else if moves.pending.last}
	<StagedActions
		label={moves.pending.last.label}
		disabled={busy}
		onconfirm={() => moves.confirmPending()}
		onundo={() => moves.cancelPending()}
		undo="cancel"
	/>
{:else if moves.routeChoice}
	<PromptAction
		label={moves.seaRoute ? 'Road instead' : 'Ship instead'}
		quiet
		onclick={() => (moves.seaRoute = !moves.seaRoute)}
	/>
{:else if held.canClaim}
	<PromptAction label="Win" tut="prompt-win" disabled={busy} onclick={() => held.claim()} />
{:else if can('roll')}
	<PromptAction
		label="Roll"
		big
		tut="prompt-roll"
		disabled={busy}
		onclick={() => send({ type: 'roll' })}
	/>
{:else if held.owe && can('discard')}
	{#if total(held.discarding)}
		<PromptAction label="Clear" quiet onclick={() => (held.discarding = [...ZERO])} />
	{/if}
	<PromptAction
		label="Discard {total(held.discarding)}/{held.owe}"
		disabled={total(held.discarding) !== held.owe || busy}
		onclick={() => held.discard()}
	/>
{:else if can('stopRoads')}
	<PromptAction label="Done" disabled={busy} onclick={() => send({ type: 'stopRoads' })} />
{:else if onresults}
	<PromptAction label="Back to the results" onclick={onresults} />
{:else if moves.main && moves.mode}
	<PromptAction label="Cancel" quiet onclick={() => (moves.mode = null)} />
{:else if trade.open}
	<PromptAction label="Cancel" quiet onclick={() => trade.cancel()} />
{:else if moves.main && can('end')}
	{#if !trade.second}{@render tradeButton(null)}{/if}
	<button
		class="btn-secondary h-11 min-w-11 justify-center px-3"
		data-tut="act:bank"
		aria-label="Trade with the bank"
		disabled={busy}
		onclick={() => tutor.guard('trade', true, () => trade.startBank(), true)}
	>
		<Icon name="coins" size={16} /><span class="@max-md:sr-only">Bank</span>
	</button>
	<PromptAction
		label="End turn"
		quiet={affordable}
		tut="prompt-end"
		disabled={busy}
		onclick={() => send({ type: 'end' })}
	/>
{:else if moves.openingCorner !== null}
	<PromptAction label="Back" quiet onclick={() => (moves.openingCorner = null)} />
{:else if trade.canTrade && !myTurn && !trade.book.toMe.length && pub}
	{@render tradeButton(pub.current)}
{/if}
