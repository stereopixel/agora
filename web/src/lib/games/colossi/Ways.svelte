<!-- Different ways to pay for what the picked card can do, just over the bar's buttons: one row for
     each deed that has a choice. The buttons then take the way picked here. -->
<script lang="ts">
	import type { Choice } from './choice.svelte.js';
	import type { Deed, Way } from './marks.js';
	import type { Names } from './words.js';

	let { choice, names }: { choice: Choice; names: Names } = $props();
	const deeds = $derived((['build', 'raise'] as const).filter((d) => choice.ways(d).length > 1));
	const every = $derived(choice.more);
	const shown = (d: Deed) => (every ? choice.ways(d) : choice.ways(d).slice(0, choice.plain(d)));
	const hidden = $derived(deeds.filter((d) => shown(d).length < choice.ways(d).length));
	const chained = $derived(hidden.some((d) => choice.ways(d)[0].means === 'chained'));
	const text = (w: Way) =>
		w.means === 'gift'
			? 'Master builders'
			: w.means === 'chained'
				? 'Free'
				: [
						w.pay.left ? `${w.pay.left} to ${names.left}` : '',
						w.pay.right ? `${w.pay.right} to ${names.right}` : ''
					]
						.filter(Boolean)
						.join(', ') || 'Own goods';
</script>

{#if deeds.length}
	<div class="ways">
		{#each deeds.filter((d) => shown(d).length > 1) as d (d)}
			<div role="radiogroup" aria-label={d === 'build' ? 'Pay to build' : 'Pay for the stage'}>
				<b>{d === 'build' ? 'Build' : 'Stage'}</b>
				{#each shown(d) as w, i (i)}
					<button
						class="way"
						role="radio"
						aria-checked={choice.way[d] === i}
						data-tut="way:{d}:{i}"
						onclick={() => (choice.way[d] = i)}
					>
						{text(w)}
					</button>
				{/each}
			</div>
		{/each}
		{#if hidden.length}
			<button class="more" onclick={() => (choice.more = true)}>
				{chained ? 'Pay for it instead' : 'Dearer ways to pay'}
			</button>
		{/if}
	</div>
{/if}

<style>
	.ways {
		display: flex;
		max-width: 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem 0.9rem;
		border: 2px solid var(--ink);
		border-radius: 0.7rem;
		background: var(--surface);
		padding: 0.3rem 0.6rem;
	}
	div[role] {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
	}
	b {
		font-size: 0.875rem;
	}
	.way {
		min-height: 2.1rem;
		border: 1.5px solid var(--line-strong);
		border-radius: 0.55rem;
		padding: 0.15rem 0.6rem;
		font-size: 0.8125rem;
		font-weight: 650;
	}
	.way[aria-checked='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--bg);
	}
	.more {
		min-height: 2.1rem;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		text-decoration: underline;
	}
	@media (pointer: coarse) {
		.way,
		.more {
			min-height: 2.75rem;
		}
	}
</style>
