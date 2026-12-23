<!-- Your objectives: the ones only you can see, then those you claimed. -->
<script lang="ts">
	import type { PrivateView, SeatView } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import { RULES } from '../data.js';
	import { paint } from '../paint.js';

	let { priv, mine }: { priv: PrivateView | null; mine: SeatView } = $props();
	const art = useArt('driftwake');
	const goals = $derived([
		...(priv?.objectives ?? []).map((o) => ({ id: o.id, tag: o.met ? 'met' : '' })),
		...mine.claimed.map((id) => ({ id, tag: 'claimed' }))
	]);
</script>

<ul class="goals" data-tut="my-objectives">
	{#each goals as g (`${g.id}${g.tag === 'claimed'}`)}
		<li class:met={g.tag === 'met'} class:claimed={g.tag === 'claimed'}>
			<img src={paint.objective(art())} alt="" />
			<span>
				<b>
					{RULES.objectives[g.id].name}{#if g.tag}<small>{g.tag}</small>{/if}
				</b>
				{RULES.objectives[g.id].text}
			</span>
		</li>
	{:else}
		<li>None yet.</li>
	{/each}
</ul>

<style>
	.goals {
		display: grid;
		gap: 0.4rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-size: 0.82rem;
		line-height: 1.3;
	}
	img {
		width: 1.9rem;
		height: 1.9rem;
		flex: none;
		object-fit: contain;
	}
	b {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.92rem;
	}
	small {
		border-radius: 0.3rem;
		background: var(--surface-2);
		padding: 0 0.4rem;
		font-size: 0.72rem;
	}
	.met small {
		background: var(--good);
		color: var(--surface);
	}
	.claimed {
		color: var(--ink-soft);
	}
</style>
