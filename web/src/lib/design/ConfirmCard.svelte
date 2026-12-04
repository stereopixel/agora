<!--
	The move waiting for your confirm, in words: what and where, what it costs and gains, the cards
	it uses (`faces`) and how many pieces go (`count`). Further choices about it (`children`) sit
	underneath. The Confirm and Cancel buttons stay in the prompt (`StagedActions`).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Null while there is nothing to confirm yet (only further choices). */
		move: { title: string; lines: string[] } | null;
		/** Pieces in the move being planned, when fewer could go. */
		count?: { n: number; max: number; set: (n: number) => void; unit: string } | null;
		/** A column beside the board: a line each, with room for the faces. */
		roomy?: boolean;
		/** The cards it uses (shown when there is room). */
		faces?: Snippet;
		children?: Snippet;
	}
	let { move, count = null, roomy = false, faces, children }: Props = $props();
</script>

<div class="flex h-full min-h-0 w-full flex-col gap-1.5 overflow-y-auto" data-confirm>
	{#if move}
		<div
			class="flex shrink-0 items-center gap-2 rounded-xl border-2 border-accent bg-accent/10 px-3 py-1.5 text-ink"
			role="status"
		>
			<div class="min-w-0 flex-1">
				<p class="text-sm leading-tight font-semibold">{move.title}</p>
				{#if roomy}
					{#each move.lines as line, i (i)}
						<p class="text-xs leading-snug text-ink-soft">{line}</p>
					{/each}
				{:else if move.lines.length}
					<!-- below the board the row is short: the details run on -->
					<p class="text-xs leading-snug text-ink-soft">{move.lines.join(' ')}</p>
				{/if}
			</div>
			{#if count && count.max > 1}
				<span
					class="flex shrink-0 items-center"
					role="group"
					aria-label="How many {count.unit} to move"
				>
					{#if count.max > 3}
						<button
							class="btn-ghost h-11 px-2 text-xs"
							aria-label="{count.n > 1 ? 'Only one of the' : 'All the'} {count.unit}"
							onclick={() => count.set(count.n > 1 ? 1 : count.max)}
						>
							{count.n > 1 ? 'One' : 'All'}
						</button>
					{/if}
					<button
						class="btn-secondary size-11"
						aria-label="Fewer {count.unit}"
						disabled={count.n <= 1}
						onclick={() => count.set(count.n - 1)}
					>
						−
					</button>
					<span class="w-7 text-center text-lg font-bold tabular-nums">{count.n}</span>
					<button
						class="btn-secondary size-11"
						aria-label="More {count.unit}"
						disabled={count.n >= count.max}
						onclick={() => count.set(count.n + 1)}
					>
						+
					</button>
				</span>
			{/if}
		</div>
		{#if roomy && faces}{@render faces()}{/if}
	{/if}
	{@render children?.()}
</div>
