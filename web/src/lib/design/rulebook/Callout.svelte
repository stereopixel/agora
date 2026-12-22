<!--
	A rulebook callout: a rule that is easy to miss (`careful`), a tip for playing well (`tip`), or
	a note on how the screen shows something (`note`), with an optional picture from the game.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '../Icon.svelte';

	interface Props {
		kind?: 'note' | 'tip' | 'careful';
		title?: string;
		art?: Snippet;
		children: Snippet;
	}
	let { kind = 'note', title, art, children }: Props = $props();
	const ICON: Record<NonNullable<Props['kind']>, IconName> = {
		note: 'info',
		tip: 'spark',
		careful: 'alert'
	};
	const WORD = { note: 'On the screen', tip: 'Tip', careful: 'Easy to miss' };
</script>

<aside class="callout {kind}">
	{#if art}
		<div class="art" aria-hidden="true">{@render art()}</div>
	{:else}
		<span class="mark"><Icon name={ICON[kind]} size={20} /></span>
	{/if}
	<div class="words">
		<p class="rb-tag">{title ?? WORD[kind]}</p>
		{@render children()}
	</div>
</aside>

<style>
	.callout {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
		gap: 0.75em;
		margin-top: 0.9em;
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: var(--surface-2);
		box-shadow: 3px 3px 0 var(--shadow-ink);
		padding: 0.8em 1em;
		font-size: 0.94em;
	}
	.mark {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border: 1.5px solid var(--rule);
		border-radius: 0.4rem;
	}
	.note .mark {
		background: var(--accent-soft);
		color: var(--accent);
	}
	.tip .mark {
		background: var(--good-soft);
		color: var(--good);
	}
	.careful {
		border-color: var(--warn);
	}
	.careful .mark {
		background: var(--warn-soft);
		color: var(--ink);
	}
	.art {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35em;
		max-width: 8rem;
	}
	.rb-tag {
		margin-bottom: 0.15em;
		font-family: var(--font-brand);
		font-weight: 800;
	}
	.words :global(p + p) {
		margin-top: 0.5em;
	}
</style>
