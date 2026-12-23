<!-- The other players, one card each: route points, trains and stations left, cards and tickets held.
     A tap lights their railway on the map. -->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { Action, PrivateView, PublicView } from '#lib/engine/mainline.js';
	import type { GameTable } from '../table.svelte.js';
	import { useArt } from '#lib/skins/art.js';
	import { matFor } from './mat.js';
	import { seatStatus } from './words.js';

	interface Props {
		watch: GameTable<PublicView, PrivateView, Action>;
		pub: PublicView;
		me: number;
		detail: boolean;
		/** Every figure fits, however many rivals. */
		roomy: boolean;
		/** Nothing is being told: say who the table waits on. */
		live: boolean;
		/** Everyone's points as far as the end has been counted. */
		totals: readonly number[] | null;
		shown: number | null;
		onshow: (seat: number) => void;
	}
	let { watch, pub, me, detail, roomy, live, totals, shown, onshow }: Props = $props();
	const art = useArt('mainline');
	const n = $derived(pub.players.length);
	const others = $derived(pub.players.map((_, k) => (me + 1 + k) % n).filter((s) => s !== me));
	const over = $derived(pub.phase === 'over');
</script>

{#each others as s (s)}
	<SeatTile
		mat={matFor(pub, s, live, !detail || (!roomy && others.length > 3), art(), totals?.[s])}
		name={watch.name(s)}
		avatar={watch.avatar(s)}
		profile={watch.publicProfile(s)}
		bot={watch.isBot(s)}
		online={watch.isBot(s) || watch.online(s)}
		turn={live && watch.waiting.includes(s) && !over}
		status={seatStatus(pub, s)}
		{over}
		compact={!detail}
		points
		showing={shown === s}
		tut="rival:{s}"
		action={shown === s ? 'Show every railway' : `Show ${watch.name(s)}'s railway`}
		onclick={() => onshow(s)}
	/>
{/each}
