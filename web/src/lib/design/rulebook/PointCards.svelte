<!--
	What scores, as picture cards for a rulebook's Play page: each a picture from the game, its
	points large, what they are counted by, its name and, under a line, what it scores at the end.
	Four in a row on wide pages, two on phones. `--rb-pic` is the ground behind the pictures.
-->
<script lang="ts" module>
	export interface Points {
		name: string;
		/** "2" */
		value: string;
		/** "a tile, +2 a banner" */
		per: string;
		/** At the end of the game, or a note: "1 a tile and a banner". */
		end?: string;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		items: Points[];
		/** "At the end" */
		endLabel?: string;
		art?: Snippet<[number]>;
	}
	let { items, endLabel = 'At the end', art }: Props = $props();
</script>

<ul class="points plain">
	{#each items as p, i (p.name)}
		<li class="card">
			{#if art}<div class="pic" aria-hidden="true">{@render art(i)}</div>{/if}
			<p class="value num">{p.value}</p>
			<p class="per">{p.per}</p>
			<p class="name">{p.name}</p>
			{#if p.end}<p class="end"><span>{endLabel}:</span> {p.end}</p>{/if}
		</li>
	{/each}
</ul>

<style>
	.points {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9.5em, 1fr));
		gap: 0.75em;
	}
	.card {
		display: grid;
		align-content: start;
		justify-items: center;
		border: 2px solid var(--rule);
		border-radius: 0.625rem;
		background: var(--surface);
		box-shadow: 3px 3px 0 var(--shadow-ink);
		padding: 0.6em 0.6em 0.75em;
		text-align: center;
	}
	.pic {
		display: grid;
		width: 100%;
		height: 7.5em;
		overflow: hidden;
		place-items: center;
		border: 1.5px solid var(--rule);
		border-radius: 0.4rem;
		background: var(--rb-pic, var(--line));
	}
	.value {
		margin-top: 0.3em;
		font-family: var(--font-brand);
		font-size: 2em;
		font-weight: 800;
		line-height: 1;
		color: var(--accent);
	}
	.per {
		font-size: 0.85em;
		color: var(--ink-soft);
	}
	.name {
		margin-top: 0.25em;
		font-weight: 700;
	}
	.end {
		align-self: stretch;
		margin-top: 0.45em;
		border-top: 1px solid var(--line);
		padding-top: 0.4em;
		font-size: 0.85em;
		color: var(--ink-soft);
	}
	.end span {
		font-weight: 600;
	}
</style>
