<!--
	The Eyrie Dynasties's Edict (RULES.md R7.5.2): the lord and its rule, then the columns as
	`EdictRows` (one row each, for your own mat) or `EdictColumns` (four columns, `compact` for an
	opponent's).
-->
<script lang="ts">
	import type { Eyrie } from '#lib/engine/briarwood.js';
	import { LORD_NAME, LORD_TEXT } from './data.js';
	import type { EdictProps } from './edict.js';
	import EdictColumns from './EdictColumns.svelte';
	import EdictRows from './EdictRows.svelte';

	interface Props extends EdictProps {
		eyrie: Eyrie;
		compact?: boolean;
		/** The lord and its rule above the columns. */
		lordLine?: boolean;
		/** One row per column, cards as chips (your column and mat). */
		rows?: boolean;
	}
	let { eyrie, compact = false, lordLine = true, rows = false, ...edict }: Props = $props();
</script>

<div class="flex flex-col gap-1.5 text-xs">
	{#if eyrie.lord && !compact && lordLine}
		<p>
			<b>{LORD_NAME[eyrie.lord]}</b>: {LORD_TEXT[eyrie.lord].text}
			{#if eyrie.spent.length}<span class="text-ink-soft">
					Disgraced: {eyrie.spent.map((l) => LORD_NAME[l]).join(', ')}.
				</span>{/if}
		</p>
	{/if}
	{#if rows}
		<EdictRows {...edict} />
	{:else}
		<EdictColumns {...edict} {compact} />
	{/if}
</div>
