<!-- One side of an offer: each good's painted card and how many. -->
<script lang="ts">
	import { GOOD_NAMES, type Counts } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';

	let { counts }: { counts: Counts } = $props();
	const art = useArt('emberholm');
</script>

{#each counts as n, r (r)}
	{#if n}
		<span class="item" title={GOOD_NAMES[r]}>
			<img src={paint.good(art(), r)} alt={GOOD_NAMES[r]} /><b class="num">{n}</b>
		</span>
	{/if}
{/each}

<style>
	.item {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
	}
	img {
		width: 1.55rem;
		height: 1.8rem;
		flex: none;
		border: 1.5px solid var(--ink);
		border-radius: 0.3rem;
		object-fit: cover;
		object-position: 50% 55%;
	}
	b {
		font-size: 0.85rem;
	}
</style>
