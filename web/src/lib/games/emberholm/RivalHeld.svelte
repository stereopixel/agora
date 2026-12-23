<!--
	What a rival holds and stands at, in one row under their name: their face-down cards as a fan
	with the count (red over the limit a 7 halves), then their longest road and watch, and
	Ashfleet's track levels. Only what the board itself doesn't show.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import { useArt } from '#lib/skins/art.js';
	import type { PublicView } from '#lib/engine/emberholm.js';
	import { piecePicFor } from './panel.js';

	/** `few`: a narrow card (rivals down the side) fans fewer backs. */
	let { mat, pub, few = false }: { mat: Mat; pub: PublicView; few?: boolean } = $props();
	const art = useArt('emberholm');
	const pic = $derived(piecePicFor(art(), pub, mat.seat));
	const SHOWN = ['road', 'ships', 'guards', 'knights', 'trade', 'politics', 'science', 'goal'];
	const stats = $derived(mat.stats.filter((s) => SHOWN.includes(s.id)));
	const most = $derived(few ? (stats.length > 3 ? 1 : 3) : stats.length > 4 ? 3 : 7);
</script>

<span class="held" class:many={stats.length > 4}>
	{#each mat.piles as p, i (p.id)}
		{#if p.count || i === 0}
			<span
				class="pile"
				class:warn={p.limit !== undefined && p.count > p.limit}
				title="{p.count} {p.label}"
			>
				<span class="fan" aria-hidden="true" data-held={i === 0 || undefined}>
					{#each Array(Math.min(p.count, most)) as _, j (j)}<img src={p.pic} alt="" />{/each}
				</span>
				<b class="num">{p.count}</b>
			</span>
		{/if}
	{/each}
	<span class="stats">
		{#each stats as s (s.id)}
			{@const src = pic(s.id)}
			<span class="stat" class:none={!Number(s.value)} title={s.label}>
				{#if src}<img class:road={s.id === 'road'} {src} alt="" />{:else}<Icon
						name="shield"
						size={14}
					/>{/if}
				<b class="num">{s.value}</b>
			</span>
		{/each}
	</span>
</span>

<style>
	.held {
		display: flex;
		width: 100%;
		height: 2.25rem;
		align-items: center;
		gap: 0.5rem;
	}
	.many {
		container-type: inline-size;
	}
	.pile {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.9rem;
	}
	.warn b {
		color: var(--danger);
	}
	.fan {
		display: flex;
	}
	.fan img {
		height: 2rem;
		border-radius: 0.2rem;
	}
	.fan img + img {
		margin-left: -0.8rem;
	}
	.stats {
		display: flex;
		gap: 0.4rem;
		margin-left: auto;
	}
	.stat {
		display: flex;
		align-items: center;
		gap: 0.15rem;
		font-size: 0.8rem;
	}
	.stat img {
		width: auto;
		height: 1.1rem;
	}
	.stat img.road {
		width: 1.3rem;
		height: auto;
	}
	/* both expansions on a narrow card: one card back, and only what they have some of */
	@container (max-width: 18.5rem) {
		.fan img + img,
		.none {
			display: none;
		}
	}
</style>
