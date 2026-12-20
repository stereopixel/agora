<!--
	Emberholm's rival seats in the desktop side rail, powered by shared `RivalsList`:
	compact `SeatPanel` cards with each rival's painted pieces, incoming trade offers, and a quick
	"Offer a trade" button when trading is open.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/design/Icon.svelte';
	import RivalsList, { type RivalEntry } from '#lib/design/table/RivalsList.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import { panelOf } from '#lib/design/table/panel.js';
	import type { PublicView } from '#lib/engine/emberholm.js';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import { artRoot } from '#lib/skins/art.js';
	import { paint } from './paint.js';
	import { piecePicFor } from './panel.js';

	interface Props {
		pub: PublicView;
		art: string | undefined;
		seats: number[];
		mats: Mat[];
		name: (seat: number) => string;
		avatar: (seat: number) => string | null;
		profile: (seat: number) => PublicProfile | null;
		isBot: (seat: number) => boolean;
		online: (seat: number) => boolean;
		seatStatus: (seat: number) => string | null;
		lastDone: Map<number, string>;
		hasOffers: (seat: number) => boolean;
		canOffer: (seat: number) => boolean;
		onoffer: (seat: number) => void;
		seatOffers: Snippet<[number]>;
	}
	let {
		pub,
		art,
		seats,
		mats,
		name,
		avatar,
		profile,
		isBot,
		online,
		seatStatus,
		lastDone,
		hasOffers,
		canOffer,
		onoffer,
		seatOffers
	}: Props = $props();

	const root = $derived(artRoot('emberholm', art));
	const rivals = $derived<RivalEntry[]>(
		seats.map((s) => ({
			seat: s,
			name: name(s),
			mat: mats[s],
			panel: panelOf(mats[s], undefined, piecePicFor(art, pub, s)),
			avatar: avatar(s),
			profile: profile(s),
			portrait: paint.piece(root, 'settlement', s),
			portraitBg: 'var(--plate-sunk)',
			bot: isBot(s),
			online: isBot(s) || online(s),
			turn: s === pub.current && pub.phase !== 'over',
			last: seatStatus(s) ?? lastDone.get(s) ?? null,
			tut: `seat:${s}`,
			matSeat: true
		}))
	);
</script>

<RivalsList variant="rail" {rivals} railShow={false}>
	{#snippet extra(r)}
		{#if hasOffers(r.seat) || canOffer(r.seat)}
			<div class="relative z-[2] flex flex-col gap-2">
				{@render seatOffers(r.seat)}
				{#if canOffer(r.seat)}
					<button
						class="btn-ghost h-9 w-full justify-center text-xs"
						onclick={() => onoffer(r.seat)}
					>
						<Icon name="swap" size={14} /> Offer {r.name} a trade
					</button>
				{/if}
			</div>
		{/if}
	{/snippet}
</RivalsList>
