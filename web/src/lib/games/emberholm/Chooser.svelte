<!--
	A pick made off the board, in the stage's tray: what an ember vein gives you, what a Harvest or
	Corner card takes, and Ashfleet's own questions (`AshChoice`).
-->
<script lang="ts">
	import {
		RESOURCES,
		RESOURCE_NAMES,
		ZERO,
		total,
		type Action,
		type Counts,
		type PrivateView,
		type PublicView
	} from '#lib/engine/emberholm.js';
	import AshChoice from './ashfleet/AshChoice.svelte';
	import type { AshUi } from './ashfleet/controller.svelte.js';
	import type { Hand } from './hand.svelte.js';
	import ResourcePicker from './ResourcePicker.svelte';

	interface Props {
		held: Hand;
		ashUi: AshUi;
		/** Ashfleet asks something. */
		ash: boolean;
		pub: PublicView;
		priv: PrivateView;
		me: number;
		have: Counts;
		busy: boolean;
		send: (a: Action) => void;
		name: (seat: number) => string;
	}
	let { held, ashUi, ash, pub, priv, me, have, busy, send, name }: Props = $props();
	const goods = RESOURCES.map((_, r) => r);
</script>

{#if ash}
	<AshChoice ui={ashUi} {pub} {priv} {me} {have} {busy} {send} {name} />
{:else if held.veinOwed > 0}
	<div class="chooser">
		<p class="text-sm font-medium">Ember vein: take {held.veinOwed}</p>
		<ResourcePicker
			{goods}
			value={held.veinPicks}
			onchange={(next) => (held.veinPicks = next)}
			max={pub.bank ?? ZERO}
			cap={held.veinOwed}
			tone="in"
			label="Resources to take"
			{busy}
		>
			{#snippet confirm()}
				<button
					class="btn-primary h-11"
					disabled={busy || total(held.veinPicks) !== held.veinOwed}
					onclick={() => held.takeVein()}
				>
					Take
				</button>
			{/snippet}
		</ResourcePicker>
	</div>
{:else if held.choosing}
	{@const c = held.choosing}
	{@const harvest = c.dev === 'harvest'}
	<div class="chooser">
		<p class="text-sm font-medium">
			{harvest ? 'Harvest: take two from the bank' : 'Corner: which resource?'}
		</p>
		<ResourcePicker
			{goods}
			value={c.picks}
			onchange={(picks) => (held.choosing = { ...c, picks })}
			max={harvest ? pub.bank : RESOURCES.map(() => 1)}
			cap={held.choosingNeed}
			tone="in"
			label={harvest ? 'Resources to take' : 'Resource to corner'}
			{busy}
			bare
		>
			{#snippet confirm()}
				<button class="btn-ghost h-11" onclick={() => (held.choosing = null)}>Cancel</button>
				<button
					class="btn-primary h-11"
					disabled={busy || total(c.picks) !== held.choosingNeed}
					onclick={() => held.confirmChoosing()}
				>
					{harvest
						? 'Take'
						: `Corner ${(RESOURCE_NAMES[c.picks.findIndex((n) => n > 0)] ?? '').toLowerCase()}`.trim()}
				</button>
			{/snippet}
		</ResourcePicker>
	</div>
{/if}

<style>
	.chooser {
		display: flex;
		width: 100%;
		max-width: 30rem;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		margin-inline: auto;
	}
</style>
