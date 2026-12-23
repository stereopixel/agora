<!--
	The other players, one card each: their points and, in one row, their seven followers, those out
	on the map faded. A tap picks their followers out on the map.
-->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/marchwall.js';
	import { useArt } from '#lib/skins/art.js';
	import type { GameTable } from '../table.svelte.js';
	import { matFor } from './mat.js';
	import { followerHref } from './px.js';
	import { FOLLOWERS } from './told.js';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		detail: boolean;
		/** Nothing is being told: say who the table waits on. */
		live: boolean;
		spotlit: number | null;
		onshow: (seat: number) => void;
	}
	let { watch, pub, me, detail, live, spotlit, onshow }: Props = $props();
	const art = useArt('marchwall');
	const others = $derived(
		pub.scores.map((_, k) => (me + 1 + k) % pub.seats).filter((s) => s !== me)
	);
	const over = $derived(pub.phase === 'finished');
	const mat = (s: number) => {
		const m = matFor(pub, s, (x) => followerHref(art(), x));
		return detail ? { ...m, stats: [] } : m;
	};
</script>

{#each others as s (s)}
	<SeatTile
		mat={mat(s)}
		name={watch.name(s)}
		avatar={watch.avatar(s)}
		profile={watch.publicProfile(s)}
		bot={watch.isBot(s)}
		online={watch.isBot(s) || watch.online(s)}
		turn={live && watch.waiting.includes(s) && !over}
		status={live && !over && pub.turn === s ? 'Placing a tile' : null}
		{over}
		compact={!detail}
		points
		showing={spotlit === s}
		tut="rival-{s}"
		action="Show {watch.name(s)}'s followers on the map"
		onclick={() => onshow(s)}
	>
		{#snippet contents()}
			<span class="home" title="{pub.supply[s]} of {FOLLOWERS} followers at home">
				{#each { length: FOLLOWERS } as _, i (i)}
					<img src={followerHref(art(), s)} alt="" class:out={i >= pub.supply[s]} />
				{/each}
				<span class="num">{pub.supply[s]} home</span>
			</span>
		{/snippet}
	</SeatTile>
{/each}

<style>
	.home {
		display: flex;
		height: 1.9rem;
		align-items: center;
		gap: 0.15rem;
	}
	img {
		height: 1.8rem;
		min-width: 0;
	}
	.out {
		opacity: 0.22;
		filter: grayscale(1);
	}
	.home span {
		margin-left: auto;
		font-size: 0.78rem;
		color: var(--ink-soft);
		white-space: nowrap;
	}
</style>
