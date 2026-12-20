<!--
	A move with several ways: uniform equal-width centered buttons per way (with a card face and
	note where it has them). Lives inside `ChoiceTray`; the prompt bar confirms or closes it.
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

<div class="chooser flex w-full flex-col gap-2" data-tut="chooser">
	<h3 class="chooser-title">{chooser.title}</h3>
	<ul class="choices grid gap-2">
		{#each chooser.choices as c, i (i)}
			<li class="flex">
				<button
					type="button"
					class="choice flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2"
					class:with-face={c.face !== undefined}
					data-tut={tutId(c.action)}
					disabled={busy}
					aria-pressed={picked === c.action}
					onclick={() => onpick(c.action)}
				>
					{#if c.face !== undefined}<span class="w-28 shrink-0">
							<CardFace face={c.face} small />
						</span>{/if}
					<span class="min-w-0">
						<span class="block text-sm font-semibold">{c.label}</span>
						{#if c.note}<span class="note block text-xs">{c.note}</span>{/if}
					</span>
				</button>
			</li>
		{/each}
	</ul>
</div>

<style>
	.chooser {
		container-type: inline-size;
	}
	.chooser-title {
		margin: 0;
		font-family: var(--font-table);
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--on-plate, var(--ink));
	}
	@container (min-width: 28rem) {
		.choices {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.choice {
		justify-content: center;
		text-align: center;
		border: 1px solid var(--plate-line, var(--line));
		background: var(--plate-sunk, var(--surface));
		color: var(--on-plate, var(--ink));
		cursor: pointer;
		transition:
			border-color 120ms ease,
			background 120ms ease;
	}
	.choice.with-face {
		justify-content: flex-start;
		text-align: left;
	}
	.choice .note {
		color: var(--on-plate-soft, var(--ink-soft));
	}
	.choice:not(:disabled):hover {
		border-color: var(--on-plate-hot, var(--accent));
		background: color-mix(in srgb, var(--on-plate-hot, var(--accent)) 10%, var(--plate-sunk, var(--surface-2)));
	}
	.choice[aria-pressed='true'] {
		border-color: var(--on-plate-hot, var(--accent));
		background: color-mix(in srgb, var(--on-plate-hot, var(--accent)) 16%, var(--plate-sunk, var(--surface)));
	}
</style>
