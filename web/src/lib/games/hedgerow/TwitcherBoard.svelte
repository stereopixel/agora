<!-- What the Twitcher has, in place of your reserve: the birds he spotted, and what the rest is worth. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { useArt } from '#lib/skins/art.js';
	import BirdCard from './BirdCard.svelte';
	import { bird } from './data.js';
	import { paint } from './paint.js';

	let { pub }: { pub: PublicView } = $props();
	const art = useArt('hedgerow');
	const t = $derived(pub.twitcher!);
	const EACH = { casual: 3, keen: 4, obsessed: 5 } as const;
	const each = $derived(EACH[pub.cfg.twitcher]);
	const lines = $derived([
		{ name: 'Birds spotted', points: t.spotted.reduce((n, b) => n + bird(b).points, 0) },
		{ name: `Birds unseen, ${t.unseen} at ${each}`, points: t.unseen * each },
		{ name: 'Eggs', points: t.eggs },
		{ name: 'Surveys', points: pub.surveys.reduce((n, s) => n + (s.points?.[1] ?? 0), 0) }
	]);
</script>

<div class="twitcher">
	<img src={paint.twitcher(art())} alt="" />
	<dl class="num">
		{#each lines as l (l.name)}<dt>{l.name}</dt>
			<dd>{l.points}</dd>{/each}
	</dl>
	<div class="birds">
		{#each t.spotted as b (b)}<div><BirdCard id={b} whole /></div>{:else}
			<p>He hasn’t spotted a bird of his own yet.</p>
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
