<!--
	Who a trade offer goes to: "Anyone" first (the default: "who wants this?"), then each other
	player. `value` is null for anyone. Shared by every game with trading.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import SeatMark from './SeatMark.svelte';

	interface Props {
		/** The players you could trade with. */
		seats: number[];
		value: number | null;
		name: (seat: number) => string;
		/** A short fact after a player's name ("5 cards"). */
		detail?: (seat: number) => string;
		/** Offer "Anyone" (off for games whose rules name one partner). */
		anyone?: boolean;
		onpick?: (seat: number | null) => void;
	}
	let { seats, value = $bindable(), name, detail, anyone = true, onpick }: Props = $props();

	function pick(s: number | null) {
		if (value === s) return;
		value = s;
		onpick?.(s);
	}
</script>

<div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Trade with">
	{#if anyone}
		<button
			class="partner"
			role="radio"
			aria-checked={value === null}
			class:on={value === null}
			onclick={() => pick(null)}
		>
			<Icon name="people" size={16} />Anyone
		</button>
	{/if}
	{#each seats as s (s)}
		<button
			class="partner"
			role="radio"
			aria-checked={value === s}
			class:on={value === s}
			onclick={() => pick(s)}
		>
			<SeatMark seat={s} size={11} /><span class="max-w-28 truncate">{name(s)}</span>
			{#if detail}<span class="text-ink-soft tabular-nums">· {detail(s)}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.partner {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--line);
		padding: 0 0.8rem;
		font-size: 0.875rem;
		font-weight: 500;
	}
	.partner.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1px var(--accent);
	}
</style>
