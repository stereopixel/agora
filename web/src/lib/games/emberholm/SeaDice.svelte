<!--
	The dice, afloat in the corner of the sea: the last roll with its total. While a new roll
	tumbles over the board (`RollOverlay`) they wait, dimmed, and shake when it lands. One size all
	game, so the island fitted around it never moves. Ashfleet's are yellow and red with the event
	die.
-->
<script lang="ts">
	import Die from './Die.svelte';
	import EventDie from './ashfleet/EventDie.svelte';

	interface Props {
		dice: readonly [number, number] | null;
		ash: boolean;
		/** Ashfleet's event die for that roll. */
		face: number | null;
		/** The gate that die opened: rings the red die. */
		gate: { ring: string; title: string } | null;
		/** A new roll is still tumbling over the board. */
		tumbling: boolean;
		/** Which roll these are, so a new one shakes. */
		rollKey: number | null;
		/** Said above the dice ("Turn 4", "Opening"). */
		caption: string;
		/** What a screen reader hears for the dice. */
		label: string;
		/** On a large board. */
		large?: boolean;
	}
	let { dice, ash, face, gate, tumbling, rollKey, caption, label, large = false }: Props = $props();
</script>

<div class="sea-dice" class:large class:ash aria-label={label || 'Not rolled yet'} role="img">
	<span class="caption" aria-hidden="true">{caption}</span>
	{#key `${rollKey}:${tumbling}`}
		<span class="row" class:shake={!!dice} class:tumbling aria-hidden="true">
			{#if dice}
				<Die n={dice[0]} tone="yellow" class="tilt-l" title="First die {dice[0]}" />
				<Die
					n={dice[1]}
					tone="red"
					class="tilt-r"
					ring={gate?.ring ?? null}
					title={gate?.title ?? `Second die ${dice[1]}`}
				/>
				{#if ash && face !== null}<EventDie {face} />{/if}
				<span class="total" class:seven={dice[0] + dice[1] === 7}>{dice[0] + dice[1]}</span>
			{:else}
				{#each Array(ash ? 3 : 2) as _, i (i)}<span class="slot"></span>{/each}
			{/if}
		</span>
	{/key}
</div>

<style>
	.row :global(.tilt-l) {
		rotate: -7deg;
	}
	.row :global(.tilt-r) {
		rotate: 6deg;
	}
	.sea-dice {
		--die-size: 1.5rem;
		display: flex;
		width: 7.25rem;
		height: 3.5rem;
		flex-direction: column;
		justify-content: center;
		gap: 0.2rem;
		border-radius: 0.75rem;
		background: var(--surface);
		padding-inline: 0.5rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	.sea-dice.ash {
		width: 9.5rem;
	}
	.sea-dice.large {
		--die-size: 2.6rem;
		width: 12rem;
		height: 5.6rem;
		border-radius: 1rem;
		padding-inline: 0.85rem;
	}
	.sea-dice.large.ash {
		width: 15rem;
	}
	.caption {
		overflow: hidden;
		font-size: 0.7rem;
		font-weight: 600;
		color: var(--ink-soft);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.large .caption {
		font-size: 0.8rem;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.row.shake {
		animation: shake 0.45s ease-out;
	}
	.row.tumbling {
		opacity: 0.25;
		animation: none;
	}
	.slot {
		width: var(--die-size);
		height: var(--die-size);
		border-radius: 22%;
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
		opacity: 0.6;
	}
	.total {
		margin-left: auto;
		font-size: 1.15rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.large .total {
		font-size: 1.6rem;
	}
	.total.seven {
		color: var(--danger);
	}
	@keyframes shake {
		0% {
			transform: translateY(-6px) rotate(-8deg);
			opacity: 0.3;
		}
		40% {
			transform: translateY(2px) rotate(5deg);
			opacity: 1;
		}
		70% {
			transform: rotate(-2deg);
		}
		100% {
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row.shake {
			animation: none;
		}
	}
</style>
