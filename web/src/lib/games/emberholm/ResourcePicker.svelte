<!--
	Pick a number of each good: tap a card to add one; once no more of it can be picked, a tap puts
	them all back (`cyclePick`, as on your hand on a 7). − and + on the keyboard step it. The picked count shows on the card: "−2" for cards leaving you (give, discard),
	"+2" for cards coming to you (take, want). Nothing is sent from here: the caller puts its
	confirm button in `confirm`. Shared by trading, a 7's discard, Ashfleet's gift/halve/owe, the
	harvest and corner cards and Tidewild's ember vein (`picks.ts` is the rule).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { GOOD_NAMES, type Counts } from '#lib/engine/emberholm.js';
	import Resource from './Resource.svelte';
	import { canAdd, cyclePick, stepPick } from './picks.js';

	interface Props {
		/** Which goods to offer, in order. */
		goods: number[];
		value: Counts;
		onchange: (next: Counts) => void;
		/** Most of each good that can be picked. */
		max: Counts;
		/** Most cards in all (a discard's count, a card's picks). */
		cap?: number;
		/** What you hold, shown on each card. */
		have?: Counts;
		/** Cards leaving you (`out`) or coming to you (`in`). */
		tone: 'out' | 'in';
		size?: 'sm' | 'md';
		/** Columns of the grid (8 goods wrap as 2 × 4). */
		cols?: number;
		label: string;
		busy?: boolean;
		/** Hide the "n of cap picked" line and Clear (when the caller says it elsewhere). */
		bare?: boolean;
		confirm?: Snippet;
	}
	let {
		goods,
		value,
		onchange,
		max,
		cap = Infinity,
		have,
		tone,
		size = 'md',
		cols = 5,
		label,
		busy = false,
		bare = false,
		confirm
	}: Props = $props();

	const picked = $derived(goods.reduce((n, g) => n + (value[g] ?? 0), 0));
	const full = $derived(Number.isFinite(cap) && picked >= cap);
	const lower = (g: number) => GOOD_NAMES[g].toLowerCase();

	/** With a single pick, tapping another card switches to it. */
	const swap = (g: number) => cap === 1 && picked === 1 && !value[g] && (max[g] ?? 0) > 0;
	function step(g: number, d: number) {
		const next =
			d > 0 && swap(g) ? value.map((_, k) => (k === g ? 1 : 0)) : stepPick(value, g, d, max, cap);
		if (next !== value) onchange(next);
	}
	function tap(g: number) {
		const next = swap(g) ? value.map((_, k) => (k === g ? 1 : 0)) : cyclePick(value, g, max, cap);
		if (next !== value) onchange(next);
	}
	function key(e: KeyboardEvent, g: number) {
		if (e.key === '+' || e.key === 'ArrowUp') step(g, 1);
		else if (e.key === '-' || e.key === 'ArrowDown' || e.key === 'Backspace') step(g, -1);
		else return;
		e.preventDefault();
	}
</script>

<div class="picker" class:in={tone === 'in'}>
	<ul
		class="grid justify-center gap-x-1.5 gap-y-2"
		style="grid-template-columns: repeat({Math.min(cols, goods.length)}, auto)"
		aria-label={label}
	>
		{#each goods as g (g)}
			{@const n = value[g] ?? 0}
			{@const add = canAdd(value, g, max, cap) || swap(g)}
			<li>
				<button
					class="card"
					class:on={n > 0}
					aria-label="{lower(g)}: {n} picked{have ? ` of ${have[g] ?? 0}` : ''}{add
						? ''
						: n
							? ', tap to put back'
							: ''}"
					aria-disabled={!add && !n ? 'true' : undefined}
					disabled={busy || (max[g] ?? 0) === 0}
					onclick={() => tap(g)}
					onkeydown={(e) => key(e, g)}
				>
					<Resource
						resource={g}
						{size}
						count={have ? (have[g] ?? 0) : null}
						faint={(max[g] ?? 0) === 0}
					/>
					{#if n}
						<span class="badge" class:in={tone === 'in'} aria-hidden="true">
							{tone === 'in' ? '+' : '−'}{n}
						</span>
					{/if}
				</button>
			</li>
		{/each}
	</ul>
	{#if !bare || confirm}
		<div class="mt-1 flex flex-wrap items-center justify-center gap-2">
			{#if !bare}
				<p class="text-xs text-ink-soft tabular-nums" aria-live="polite">
					{#if Number.isFinite(cap)}
						{picked} of {cap} picked{full && picked && cap > 1 ? ': tap one to put it back' : ''}
					{:else}
						{picked} picked
					{/if}
				</p>
				<button
					class="btn-ghost h-11 px-3 text-sm"
					disabled={busy || picked === 0}
					onclick={() => onchange(value.map((n, g) => (goods.includes(g) ? 0 : n)))}
				>
					Clear
				</button>
			{/if}
			{#if confirm}{@render confirm()}{/if}
		</div>
	{/if}
</div>

<style>
	.card {
		position: relative;
		display: inline-grid;
		min-width: 2.75rem;
		min-height: 2.75rem;
		place-items: center;
		border-radius: 0.6rem;
		padding: 0.15rem;
	}
	.card[aria-disabled='true'] {
		cursor: default;
	}
	.card:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.badge {
		position: absolute;
		top: -0.3rem;
		left: -0.25rem;
		border-radius: 999px;
		background: var(--danger);
		padding: 0 0.35rem;
		color: var(--danger-ink);
		font-size: 0.72rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		box-shadow: 0 0 0 1.5px var(--surface);
	}
	.badge.in {
		background: var(--accent);
		color: var(--accent-ink);
	}
	/* a picked card is outlined in its side's colour, as well as badged */
	.card.on {
		box-shadow: inset 0 0 0 2px var(--danger);
	}
	.picker.in .card.on {
		box-shadow: inset 0 0 0 2px var(--accent);
	}
</style>
