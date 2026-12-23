<!-- What a player gets by the terms: each part as its picture and amount. -->
<script lang="ts">
	import type { Share } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import HazardDie from '../HazardDie.svelte';
	import { paint } from '../paint.js';

	let { share, dice = false }: { share: Omit<Share, 'seat'>; dice?: boolean } = $props();
	const art = useArt('driftwake');
	const parts = $derived(
		(
			[
				['Prestige', share.prestige, paint.prestige(art())],
				['Credits', share.credits, paint.credits(art())],
				['bonus cards', share.bonus, paint.bonus(art())]
			] as const
		).filter(([, n]) => n)
	);
</script>

<span class="share">
	{#each parts as [label, n, src] (label)}
		<span title="{n} {label}"><img {src} alt={label} /><b class="num">{n}</b></span>
	{/each}
	{#if dice && share.dice}
		<span title="{share.dice} hazard dice">
			<HazardDie face={0} rolling size={16} /><b class="num">{share.dice}</b>
		</span>
	{/if}
	{#if !parts.length && !(dice && share.dice)}<small>nothing</small>{/if}
</span>

<style>
	.share,
	.share span {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	.share {
		gap: 0.45rem;
	}
	img {
		width: 1.15rem;
		height: 1.15rem;
		object-fit: contain;
	}
	small {
		opacity: 0.85;
	}
</style>
