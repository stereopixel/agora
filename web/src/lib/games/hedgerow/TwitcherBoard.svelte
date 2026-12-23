<!-- What the Twitcher has, in place of your reserve: the birds they spotted, and what the rest is worth. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { useArt } from '#lib/skins/art.js';
	import BirdCard from './BirdCard.svelte';
	import { twitcherScores } from './closing.js';
	import { paint } from './paint.js';

	let { pub }: { pub: PublicView } = $props();
	const art = useArt('hedgerow');
	const t = $derived(pub.twitcher!);
	const lines = $derived(twitcherScores(pub));
</script>

<div class="twitcher">
	<img src={paint.twitcher(art())} alt="" />
	<dl class="num">
		{#each lines as l (l.name)}<dt>{l.name} <small>{l.how}</small></dt>
			<dd>{l.points}</dd>{/each}
	</dl>
	<div class="birds">
		{#each t.spotted as b (b)}<div><BirdCard id={b} whole /></div>{:else}
			<p>The Twitcher hasn’t spotted a bird yet.</p>
		{/each}
	</div>
</div>

<style>
	.twitcher {
		display: grid;
		min-height: 0;
		grid-column: 1 / -1;
		grid-row: span 3;
		grid-template-columns: auto minmax(0, 1fr);
		align-content: center;
		align-items: center;
		gap: 0.6rem 1.2rem;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		padding: 0.8rem;
		color: var(--hg-ink);
	}
	img {
		width: clamp(5rem, 14vw, 11rem);
		object-fit: contain;
	}
	dl {
		display: grid;
		max-width: 24rem;
		grid-template-columns: 1fr auto;
		gap: 0.15rem 1rem;
		font-size: 1rem;
	}
	small {
		font-size: 0.8125rem;
	}
	dd {
		font-weight: 800;
		text-align: right;
	}
	.birds {
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: repeat(auto-fit, minmax(6.5rem, 9.5rem));
		gap: 0.5rem;
	}
</style>
