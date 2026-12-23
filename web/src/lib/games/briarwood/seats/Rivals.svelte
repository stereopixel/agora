<!--
	The other players, one card each and all one height (`SeatTile`): points, cards in hand, the
	faction and its row (`RivalSide`). A tap opens their faction board.
-->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
	import type { GameTable } from '../../table.svelte.js';
	import { FACTION_NAME, FACTION_SHORT } from '../data.js';
	import { tileMat } from './mats.js';
	import RivalSide from './RivalSide.svelte';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		detail: boolean;
		/** The story is told: say who the table waits on. */
		live: boolean;
		onvisit: (seat: number) => void;
	}
	let { watch, pub, me, detail, live, onvisit }: Props = $props();
	const others = $derived(
		pub.players.map((_, k) => (me + 1 + k) % pub.players.length).filter((s) => s !== me)
	);
</script>

{#each others as s (s)}
	{@const f = pub.players[s].faction}
	<SeatTile
		mat={tileMat(pub, s)}
		name={watch.name(s)}
		avatar={watch.avatar(s)}
		profile={watch.publicProfile(s)}
		bot={watch.isBot(s)}
		online={watch.isBot(s) || watch.online(s)}
		turn={live && watch.waiting.includes(s) && pub.phase.type !== 'over'}
		status={f ? (detail ? FACTION_NAME[f] : FACTION_SHORT[f]) : 'Choosing a faction'}
		over={pub.phase.type === 'over'}
		compact={!detail}
		points
		tut="seat:{s}"
		action={f ? `Open the ${FACTION_NAME[f]} board` : `${watch.name(s)}, no faction yet`}
		onclick={() => f && onvisit(s)}
	>
		{#snippet contents()}<RivalSide {pub} seat={s} />{/snippet}
	</SeatTile>
{/each}
