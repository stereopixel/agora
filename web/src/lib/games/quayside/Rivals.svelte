<!--
	Quayside's rival seats in the desktop side rail, powered by shared `RivalsList`:
	compact `SeatPanel` cards with painted claim stakes, each rival's face-up tiles, incoming
	trade offers, and an "Offer to ..." button when trading is open.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/design/Icon.svelte';
	import RivalsList, { type RivalEntry } from '#lib/design/table/RivalsList.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import { ART } from './px.js';

	interface Props {
		seats: number[];
		mats: Mat[];
		name: (seat: number) => string;
		avatar: (seat: number) => string | null;
		profile: (seat: number) => PublicProfile | null;
		isBot: (seat: number) => boolean;
		online: (seat: number) => boolean;
		waitingOnlyOn: (seat: number) => boolean;
		seatStatus: (seat: number) => string | null;
		shown: number | null;
		onshow: (seat: number) => void;
		canOffer: (seat: number) => boolean;
		onoffer: (seat: number) => void;
		tilesOf: Snippet<[number]>;
		seatOffers: Snippet<[number]>;
	}
	let {
		seats,
		mats,
		name,
		avatar,
		profile,
		isBot,
		online,
		waitingOnlyOn,
		seatStatus,
		shown,
		onshow,
		canOffer,
		onoffer,
		tilesOf,
		seatOffers
	}: Props = $props();

	const rivals = $derived<RivalEntry[]>(
		seats.map((s, i) => ({
			seat: s,
			name: name(s),
			mat: mats[s],
			avatar: avatar(s),
			profile: profile(s),
			portrait: ART.href('stake', s),
			bot: isBot(s),
			online: isBot(s) || online(s),
			turn: waitingOnlyOn(s),
			last: seatStatus(s),
			showing: shown === s,
			tut: i === 0 ? 'opp-panel' : undefined,
			matSeat: true,
			onclick: () => onshow(s)
		}))
	);
</script>

<RivalsList variant="rail" {rivals}>
	{#snippet extra(r)}
		<div class="relative z-[2] flex flex-col gap-2">
			{@render tilesOf(r.seat)}
			{@render seatOffers(r.seat)}
			{#if canOffer(r.seat)}
				<button
					class="btn-ghost h-9 w-full justify-center text-xs"
					data-tut="offer-to:{r.seat}"
					onclick={() => onoffer(r.seat)}
				>
					<Icon name="swap" size={14} /> Offer to {r.name}
				</button>
			{/if}
		</div>
	{/snippet}
</RivalsList>
