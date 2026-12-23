<!--
	Which of several things a sheet shows (whose cards, which pile): the same tabs as the phone's
	sections, in one row that wraps. A player's tab carries their colour.
-->
<script lang="ts" generics="T extends string | number">
	import { seatVar } from './table/seats.js';

	interface Tab {
		id: T;
		label: string;
		/** How many are in it. */
		count?: number;
		seat?: number;
	}
	let {
		tabs,
		value,
		label,
		onpick
	}: { tabs: Tab[]; value: T | null; label: string; onpick: (id: T) => void } = $props();
</script>

<div class="tabs" role="tablist" aria-label={label}>
	{#each tabs as t (t.id)}
		<button
			type="button"
			role="tab"
			aria-selected={value === t.id}
			onclick={() => onpick(t.id)}
			style:--c={t.seat === undefined ? null : seatVar(t.seat)}
			class:seat={t.seat !== undefined}
		>
			{t.label}{#if t.count !== undefined}<b>{t.count}</b>{/if}
		</button>
	{/each}
</div>

<style>
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	button {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0 0.85rem;
		color: var(--ink);
		font-size: 0.875rem;
		font-weight: 650;
	}
	button:hover {
		background: color-mix(in srgb, var(--ink) 14%, var(--surface-2));
	}
	button[aria-selected='true'] {
		background: var(--ink);
		color: var(--bg);
	}
	.seat::before {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 0.2rem;
		background: var(--c);
		content: '';
	}
	b {
		font-family: var(--font-mono);
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
	}
</style>
