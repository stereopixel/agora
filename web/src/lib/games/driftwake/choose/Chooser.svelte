<!--
	A move with several ways: one button per way (a card face and a note where it has them). The
	prompt bar confirms or closes it.
-->
<script lang="ts">
	import CardFace from '../CardFace.svelte';
	import type { ChooserState } from '../table.types.js';
	import type { Action } from '#lib/engine/driftwake.js';

	let {
		chooser,
		busy,
		onpick,
		picked
	}: {
		chooser: ChooserState;
		busy: boolean;
		onpick: (a: Action) => void;
		/** The choice waiting for your confirm. */
		picked?: Action;
	} = $props();
	const tutId = (a: Action): string => {
		if (a.type === 'keepObjectives') return `choice-drop-${a.drop}`;
		if (a.type === 'play') return `choice-play-${a.how.alt ? 'alt' : 'main'}`;
		return `choice-${a.type}`;
	};
</script>

<div class="chooser flex w-full flex-col gap-1.5 rounded-xl p-2" data-tut="chooser">
	<h3 class="text-sm font-semibold">{chooser.title}</h3>
	<ul class="choices grid gap-1.5">
		{#each chooser.choices as c, i (i)}
			<li>
				<button
					type="button"
					class="choice flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left"
					data-tut={tutId(c.action)}
					disabled={busy}
					aria-pressed={picked === c.action}
					onclick={() => onpick(c.action)}
				>
					{#if c.face !== undefined}<span class="w-28 shrink-0">
							<CardFace face={c.face} small />
						</span>{/if}
					<span class="min-w-0">
						<span class="block text-sm font-medium">{c.label}</span>
						{#if c.note}<span class="block text-xs text-ink-soft">{c.note}</span>{/if}
					</span>
				</button>
			</li>
		{/each}
	</ul>
</div>

<style>
	.chooser {
		background: var(--surface);
		border: 1px solid var(--line);
	}
	/* Two columns where the mat is wide enough (below the board on a desktop). */
	.chooser {
		container-type: inline-size;
	}
	@container (min-width: 36rem) {
		.choices {
			grid-template-columns: 1fr 1fr;
		}
	}
	.choice {
		border: 1px solid var(--line);
		background: var(--surface);
	}
	.choice:not(:disabled):hover {
		background: var(--surface-2);
	}
	.choice[aria-pressed='true'] {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
	}
</style>
