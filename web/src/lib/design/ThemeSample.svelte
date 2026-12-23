<!--
	A small table in a theme (`design/themes.ts`), for the pickers and the shop: a player's card and
	the bar with its button. `both` shows it by day and by night, side by side; `over` leaves the
	middle clear, to lay on the tiles' own picture.
-->
<script lang="ts">
	import { themeById, themeStyle } from './themes.js';

	interface Props {
		/** The theme's id; none is the site's own look. */
		theme?: string;
		both?: boolean;
		over?: boolean;
		class?: string;
	}
	let { theme, both = false, over = false, class: klass = '' }: Props = $props();
	const style = $derived(themeStyle(themeById(theme)));
</script>

{#snippet table(mode: 'light' | 'dark' | null)}
	<div class="mini table-theme" class:over style="{style}; {mode ? `color-scheme: ${mode}` : ''}">
		<div class="card">
			<i class="dot"></i>
			<span><b></b><s></s></span>
			<em>24</em>
		</div>
		<div class="bar"><b></b><u></u></div>
	</div>
{/snippet}

<div class="sample {klass}" aria-hidden="true">
	{#if both}{@render table('light')}{@render table('dark')}{:else}{@render table(null)}{/if}
</div>

<style>
	.sample {
		container-type: size;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		width: 100%;
		height: 100%;
	}
	.mini {
		display: flex;
		min-width: 0;
		flex-direction: column;
		justify-content: space-between;
		gap: 6cqh;
		padding: 7cqh 3.5cqw;
		background: var(--bg);
		font-size: clamp(0.5rem, 11cqh, 1.5rem);
	}
	.mini.over {
		background: none;
	}
	.card,
	.bar {
		display: flex;
		align-items: center;
		gap: 0.4em;
		padding: 0.4em;
		border: max(1px, 0.09em) solid var(--rule);
		border-radius: calc(var(--ui-radius-panel) * 0.6);
		background: var(--surface);
		box-shadow: 0.16em 0.16em 0 var(--shadow-ink);
	}
	.over .card {
		width: min(46%, 12em);
	}
	.dot {
		width: 1.5em;
		aspect-ratio: 1;
		flex: none;
		border-radius: calc(var(--ui-radius) * 0.6);
		background: var(--seat-1);
	}
	span {
		display: grid;
		flex: 1;
		gap: 0.3em;
	}
	b,
	s,
	u {
		display: block;
		height: 0.34em;
		border-radius: 1em;
		background: var(--ink);
	}
	b {
		width: 70%;
	}
	s {
		width: 45%;
		background: var(--ink-soft);
	}
	.bar b {
		width: 40%;
		margin-right: auto;
	}
	u {
		width: 2.6em;
		height: 1.1em;
		border: max(1px, 0.09em) solid var(--rule);
		border-radius: calc(var(--ui-radius) * 0.6);
		background: var(--accent);
	}
	em {
		color: var(--ink);
		font-family: var(--font-brand);
		font-style: normal;
		font-weight: 800;
		line-height: 1;
	}
</style>
