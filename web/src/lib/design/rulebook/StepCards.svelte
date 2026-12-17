<!--
	A turn as picture cards, for a rulebook's Play page: each step a picture from the game, its
	number and name, and one line. The step being played is lit (`state: 'now'`), the ones done
	marked. Three or four in a row on wide pages, stacked on phones. A game sets `--rb-pic` (a
	background) for the ground behind its pictures.
-->
<script lang="ts" module>
	export interface Step {
		title: string;
		text: string;
		state?: 'now' | 'done' | 'next';
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		steps: Step[];
		/** Step `i`'s picture: decorative, the words say it all. */
		art?: Snippet<[number]>;
	}
	let { steps, art }: Props = $props();
</script>

<ol class="steps plain" style:--n={steps.length}>
	{#each steps as s, i (i)}
		<li class="step" class:now={s.state === 'now'} class:done={s.state === 'done'}>
			{#if art}<div class="pic" aria-hidden="true">{@render art(i)}</div>{/if}
			<p class="name">
				<span class="n">{i + 1}</span>{s.title}
				{#if s.state === 'now'}<span class="tag">now</span>{/if}
			</p>
			<p class="text">{s.text}</p>
		</li>
	{/each}
</ol>

<style>
	.steps {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.75em;
	}
	@container rb (max-width: 34rem) {
		.steps {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.step {
		display: grid;
		align-content: start;
		gap: 0.3em;
		border: 2px solid transparent;
		border-radius: var(--plate-radius);
		background: var(--surface-2);
		padding: 0.6em;
	}
	.step.now {
		border-color: var(--accent);
	}
	.pic {
		display: grid;
		height: 9.5em;
		place-items: center;
		margin-bottom: 0.3em;
		border-radius: var(--plate-radius-sm);
		/* the game's own ground behind the picture (`--rb-pic`, e.g. a meadow texture) */
		background: var(--rb-pic, var(--line));
		overflow: hidden;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.45em;
		font-weight: 650;
	}
	.n {
		display: grid;
		flex: none;
		width: 1.45em;
		height: 1.45em;
		place-items: center;
		border-radius: 0.35em;
		background: var(--accent);
		font-size: 0.8em;
		color: var(--accent-ink);
	}
	/* done: the tick colour on its own soft ground, readable in light and dark */
	.done .n {
		background: var(--good-soft);
		color: var(--good);
		box-shadow: inset 0 0 0 1.5px var(--good);
	}
	.tag {
		border-radius: 0.3em;
		background: var(--accent);
		padding: 0.05em 0.45em;
		font-size: 0.72em;
		font-weight: 700;
		color: var(--accent-ink);
	}
	.text {
		font-size: 0.92em;
		line-height: 1.45;
		color: var(--ink-soft);
	}
</style>
