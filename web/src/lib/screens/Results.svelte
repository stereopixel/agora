<!--
	The end of a game, over the table: the winner, the final standings (scores count up, rows
	arrive in order) and, if the game kept one, the hand-by-hand breakdown. Also used for games
	that stopped early (a forfeit, a vote, a cheat caught): then `message` explains and there may
	be no standings.
-->
<script lang="ts" module>
	export interface Standing {
		seat: number;
		name: string;
		score: number;
		rank: number;
		you: boolean;
	}
	export interface BreakdownRow {
		label: string;
		points: number[];
		/** A mark after the row label (🌙 for a shot moon). */
		note?: string;
		/** Seats whose cell is a penalty. */
		flagged?: number[];
	}
</script>

<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { Tween, prefersReducedMotion } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import Icon from '#lib/design/Icon.svelte';

	interface Props {
		headline: string;
		/** Why it ended, when it didn't end normally. */
		message?: string | null;
		tone?: 'win' | 'neutral' | 'alert';
		standings?: Standing[];
		/** "Lowest score wins." */
		rule?: string;
		breakdown?: BreakdownRow[];
		home?: string;
		/** A second action ("Play again with bots"). */
		again?: { label: string; onclick: () => void } | null;
		/** A way to look at the table as it ended ("Look at the map"); hides this until you return. */
		look?: { label: string; onclick: () => void } | null;
		/** How scores read ("846,000"); plain numbers by default. */
		format?: (n: number) => string;
		/** The breakdown's first column ("Hand", "Year"). */
		rowLabel?: string;
		/** The breakdown toggle's words ("where the points came from"); `every <row label>` by default. */
		breakdownLabel?: string;
	}
	let {
		headline,
		message = null,
		tone = 'win',
		standings = [],
		rule,
		breakdown = [],
		home = '/',
		again = null,
		look = null,
		format = String,
		rowLabel = 'Hand',
		breakdownLabel
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const progress = new Tween(0, { duration: 1100, easing: cubicOut });
	$effect(() => {
		progress.set(1, { duration: motion ? 1100 : 0, delay: motion ? 350 : 0 });
	});
	let showBreakdown = $state(false);
	const names = $derived(
		[...standings].sort((a, b) => a.seat - b.seat).map((s) => (s.you ? 'You' : s.name))
	);
</script>

<div
	class="absolute inset-0 z-50 grid place-items-end overflow-y-auto bg-black/50 sm:place-items-center sm:p-4"
	transition:fade={{ duration: 250 * motion }}
>
	<div
		class="w-full max-w-md rounded-t-3xl border border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink shadow-float select-text sm:rounded-3xl sm:p-7"
		in:fly={{ y: 24, duration: 380 * motion }}
		role="dialog"
		aria-modal="true"
		aria-labelledby="results-title"
	>
		<div class="flex items-center gap-3.5">
			<span
				class="grid size-12 shrink-0 place-items-center rounded-2xl {tone === 'win'
					? 'bg-accent text-accent-ink'
					: tone === 'alert'
						? 'bg-danger-soft text-danger'
						: 'bg-surface-2 text-ink-soft'}"
			>
				<Icon name={tone === 'win' ? 'trophy' : tone === 'alert' ? 'shield' : 'leave'} size={24} />
			</span>
			<div class="min-w-0">
				<h2 id="results-title" class="text-2xl leading-tight font-semibold">
					{headline}
				</h2>
				{#if rule && standings.length}<p class="mt-0.5 text-sm text-ink-soft">{rule}</p>{/if}
			</div>
		</div>

		{#if message}
			<p class="mt-4 text-sm leading-relaxed text-ink-soft">{message}</p>
		{/if}

		{#if standings.length}
			<ol class="mt-5 space-y-2">
				{#each standings as s, i (s.seat)}
					<li
						class="relative flex items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 {s.rank ===
						1
							? 'bg-accent-soft'
							: 'bg-surface-2'}"
						in:fly={{ x: -16, duration: 300 * motion, delay: (250 + i * 110) * motion }}
					>
						<span class="relative w-5 text-center text-lg font-semibold tabular-nums">
							{s.rank}
						</span>
						<SeatChip name={s.name} seat={s.seat} size="sm" class="relative" />
						<span class="relative min-w-0 flex-1 truncate font-medium">
							{s.name}{#if s.you}<span class="text-ink-soft">&nbsp;(you)</span>{/if}
						</span>
						<span class="relative text-lg font-semibold tabular-nums">
							{format(Math.round(s.score * progress.current))}
						</span>
					</li>
				{/each}
			</ol>
		{/if}

		{#if breakdown.length}
			<button
				class="mt-3 flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink"
				aria-expanded={showBreakdown}
				onclick={() => (showBreakdown = !showBreakdown)}
			>
				<Icon name="list" size={16} />
				{showBreakdown ? 'Hide' : 'Show'}
				{breakdownLabel ?? `every ${rowLabel.toLowerCase()}`}
			</button>
			{#if showBreakdown}
				<div
					class="mt-2 max-h-56 overflow-auto rounded-xl border border-line"
					transition:fade={{ duration: 150 * motion }}
				>
					<table class="w-full text-sm tabular-nums">
						<thead class="sticky top-0 bg-surface-2 text-ink-soft">
							<tr>
								<th class="px-3 py-1.5 text-left font-medium">{rowLabel}</th>
								{#each names as n, s (s)}
									<th class="max-w-16 truncate px-2 py-1.5 text-right font-medium">{n}</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each breakdown as row, i (i)}
								<tr class="border-t border-line">
									<td class="px-3 py-1 whitespace-nowrap">
										{row.label}{row.note ? ` ${row.note}` : ''}
									</td>
									{#each row.points as p, s (s)}
										<td
											class="px-2 py-1 text-right {row.flagged?.includes(s)
												? 'font-semibold text-danger'
												: ''}"
										>
											{format(p)}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		{/if}

		{#if look}
			<button class="btn-secondary mt-4 w-full" onclick={look.onclick}>{look.label}</button>
		{/if}

		<div class="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
			{#if again}
				<button class="btn-primary sm:flex-1" onclick={again.onclick}>{again.label}</button>
				<a href={home} class="btn-secondary sm:flex-1">Back to the start</a>
			{:else}
				<a href={home} class="btn-primary sm:flex-1">Back to the start</a>
			{/if}
		</div>
	</div>
</div>
