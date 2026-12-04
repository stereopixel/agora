<!-- What happened, turn by turn, each headed in its player's colour. -->
<script lang="ts" generics="E extends { type: string; seat?: number }">
	import { byTurn } from './log.js';

	interface Props {
		events: readonly E[];
		name: (seat: number) => string;
		/** An event's line, or null for the ones that say nothing. */
		line: (e: E) => string | null;
		/** What a turn is headed with ("Ada’s turn"). */
		heading?: (seat: number) => string;
		/** A word beside a turn's heading (their faction). */
		tag?: (seat: number) => string | null;
	}
	let { events, name, line, heading, tag }: Props = $props();
</script>

<ol class="flex flex-col gap-2 text-sm">
	{#each byTurn(events) as t (t.key)}
		{@const lines = t.events.map(line).filter((l): l is string => !!l)}
		<li class="turn" style={t.seat === null ? '' : `--c: var(--seat-${t.seat})`}>
			<h4>
				{#if t.seat === null}
					Earlier
				{:else}
					{@const note = tag?.(t.seat)}
					<span class="dot" aria-hidden="true"></span>
					{heading?.(t.seat) ?? `${name(t.seat)}’s turn`}
					{#if note}<span class="note">{note}</span>{/if}
				{/if}
			</h4>
			<ol>
				{#each lines as l, i (lines.length - i)}
					<li class="rounded px-2 py-1 odd:bg-surface-2">{l}</li>
				{:else}
					<li class="px-2 py-1 text-ink-soft">Nothing yet.</li>
				{/each}
			</ol>
		</li>
	{/each}
</ol>

<style>
	.turn {
		border-left: 4px solid var(--c, var(--line-strong));
		padding-left: 0.4rem;
	}
	h4 {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.75rem;
		font-weight: 750;
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 999px;
		background: var(--c);
	}
	.note {
		font-weight: 500;
		color: var(--ink-soft);
	}
</style>
