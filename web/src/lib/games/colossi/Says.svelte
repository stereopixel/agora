<!-- What a building or a stage does, in plain words: each effect's marks with what they are, and under
     them the sentence that marks can't say. `brief`: the marks, and only the sentences without any. -->
<script lang="ts">
	import type { Effect } from '#lib/engine/colossi.js';
	import Effects from './Effects.svelte';
	import { besideMarks, POWERS_BRIEF } from './words.js';

	interface Props {
		effects: readonly Effect[];
		size?: number;
		brief?: boolean;
	}
	let { effects, size = 22, brief = false }: Props = $props();
	/** What is only words goes under the marks. */
	const ordered = $derived(
		[...effects].sort((a, b) => Number(a.type === 'power') - Number(b.type === 'power'))
	);
</script>

{#each ordered as e, i (i)}
	{@const says = besideMarks(e)}
	{#if e.type !== 'power'}
		<span class="does">
			<Effects effects={[e]} {size} />
			{#if !brief && says.noun}{says.noun}{/if}
		</span>
	{/if}
	{#if e.type === 'power'}<span class="line">{brief ? POWERS_BRIEF[e.power] : says.line}</span>
	{:else if says.line && !brief}<span class="line">{says.line}</span>{/if}
{/each}

<style>
	.does {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.35rem;
		font-weight: 650;
	}
	.line {
		width: 100%;
		line-height: 1.2;
	}
</style>
