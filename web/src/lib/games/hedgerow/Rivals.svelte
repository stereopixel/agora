<!-- The other players, one card each: turns left, birds in hand, eggs, their food, and a small map of
     their reserve. A tap opens the reserve in place of yours. Alone, the Twitcher. -->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/hedgerow.js';
	import { useArt } from '#lib/skins/art.js';
	import type { GameTable } from '../table.svelte.js';
	import { TWITCHER, twitcherMat, matFor } from './mat.js';
	import { paint } from './paint.js';
	import Tiny from './Tiny.svelte';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		detail: boolean;
		live: boolean;
		totals: readonly number[] | null;
		shown: number | null;
		onshow: (seat: number) => void;
	}
	let { watch, pub, me, detail, live, totals, shown, onshow }: Props = $props();
	const art = useArt('hedgerow');
	const n = $derived(pub.players.length);
	const others = $derived(pub.players.map((_, k) => (me + 1 + k) % n).filter((s) => s !== me));
	const over = $derived(pub.phase === 'over');
</script>

{#each others as s (s)}
	<SeatTile
		mat={matFor(pub, s, art(), totals?.[s])}
		name={watch.name(s)}
		avatar={watch.avatar(s)}
		profile={watch.publicProfile(s)}
		bot={watch.isBot(s)}
		online={watch.isBot(s) || watch.online(s)}
		turn={live && watch.waiting.includes(s) && !over}
		status={pub.phase === 'keeping' ? (pub.players[s].kept ? 'Ready' : 'Choosing') : null}
		{over}
		compact={!detail}
		points
		showing={shown === s}
		tut="rival:{s}"
		action={shown === s ? 'Back to your reserve' : `Look at ${watch.name(s)}'s reserve`}
		onclick={() => onshow(s)}
	>
		{#snippet contents()}<Tiny player={pub.players[s]} />{/snippet}
	</SeatTile>
{/each}
{#if pub.twitcher}
	<SeatTile
		mat={twitcherMat(pub, art(), totals?.[TWITCHER])}
		name="The Twitcher"
		portrait={paint.twitcher(art())}
		bot
		turn={false}
		{over}
		compact={!detail}
		points
		showing={shown === TWITCHER}
		tut="twitcher"
		action={shown === TWITCHER ? 'Back to your reserve' : 'Look at what the Twitcher has'}
		onclick={() => onshow(TWITCHER)}
	/>
{/if}
