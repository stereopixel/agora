<!-- What the Twitcher has, in place of your reserve: the birds they spotted, and what the rest is worth. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { useArt } from '#lib/skins/art.js';
	import BirdCard from './BirdCard.svelte';
	import type { ScoreScene } from './closing.js';
	import Counted, { type Counting } from './Counted.svelte';
	import { twitcherScores } from './scores.js';
	import { paint } from './paint.js';

	interface Props {
		pub: PublicView;
		wide: boolean;
		/** The final count: what is being counted now, and the points on each bird. */
		scene?: ScoreScene | null;
		counting?: Counting | null;
	}
	let { pub, wide, scene = null, counting = null }: Props = $props();
	const art = useArt('hedgerow');
	const t = $derived(pub.twitcher!);
	const lines = $derived(twitcherScores(pub));
</script>

<div class="twitcher">
	<img src={paint.twitcher(art())} alt="" />
	<dl class="num">
		{#each lines as l (l.name)}
			{@const told = !scene || scene.list.some((x) => x.label === l.name)}
			<div class:now={scene?.name === l.name}>
				<dt>
					{l.name}
					{#if wide}<small>{l.how}</small>{/if}
				</dt>
				<dd class:wait={!told}>{l.points}</dd>
			</div>
		{/each}
	</dl>
	<div class="birds">
		{#each t.spotted as b, i (b)}
			{@const key = `spotted:${i}`}
			<div class="spotted">
				<BirdCard
					id={b}
					tiny={!wide}
					on={counting?.of.has(key)}
					dim={!!counting && !counting.of.has(key)}
				/>
				{#if counting}<Counted {counting} at={key} tiny={!wide} />{/if}
			</div>
		{:else}
			<p>The Twitcher hasn’t spotted a bird yet.</p>
		{/each}
	</div>
</div>

<style>
	.twitcher {
		display: grid;
		min-height: 0;
		grid-column: 1 / -1;
		grid-row: 1 / span 3;
		grid-template: minmax(0, 1fr) minmax(0, 1.2fr) / auto minmax(0, 1fr);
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
		height: 100%;
		min-height: 0;
		object-fit: contain;
	}
	dl {
		display: grid;
		max-width: 24rem;
		font-size: 1rem;
	}
	dl > div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		border-radius: 0.35rem;
		padding: 0.08rem 0.5rem;
	}
	.now {
		background: var(--hg-now);
	}
	.wait {
		visibility: hidden;
	}
	/* a card's shape at the height there is; narrower when there are many */
	.spotted {
		height: 100%;
		min-width: 0;
		aspect-ratio: 5 / 7;
		position: relative;
	}
	small {
		font-size: 0.8125rem;
	}
	dd {
		font-weight: 800;
		text-align: right;
	}
	.birds {
		display: flex;
		height: 100%;
		min-height: 0;
		grid-column: 1 / -1;
		gap: 0.5rem;
	}
</style>
