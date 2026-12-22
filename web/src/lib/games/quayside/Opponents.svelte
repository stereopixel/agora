<!--
	The other players in `TableFrame`'s opponents region: one `SeatTile` each, clockwise from you.
	With `detail` (a wide layout with height to spare) each card shows their face-up tiles (repeats
	collapse to ×N) and, while trading, an Offer button, and tapping it shows their lots on the
	board. Their tiles are one row that fans out as it fills, so every card keeps one height.
	Without it (phones, phone landscape) cards are compact, tapping opens their side of
	the table (`onpeek`), and the Offer button is the card's right end. Offering is always its own
	button: a tap on the card only ever shows you that player.
-->
<script lang="ts">
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import type { PublicView } from '#lib/engine/quayside.js';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
	import Icon from '#lib/design/Icon.svelte';
	import { tileCounts } from './tiles.js';
	import TradeTile from './TradeTile.svelte';
	import { useSpotlight } from '#lib/design/table/spotlight.svelte.js';
	import { pileLit } from './lights.js';

	const spot = useSpotlight();

	interface Props {
		pub: PublicView;
		seats: number[];
		mats: Mat[];
		detail: boolean;
		name: (seat: number) => string;
		avatar: (seat: number) => string | null;
		profile: (seat: number) => PublicProfile | null;
		isBot: (seat: number) => boolean;
		online: (seat: number) => boolean;
		turn: (seat: number) => boolean;
		status: (seat: number) => string | null;
		/** Offers between you and them. */
		notes: (seat: number) => number;
		pulse: (seat: number) => DeltaPulse | null;
		shown: number | null;
		canOffer: (seat: number) => boolean;
		onoffer: (seat: number) => void;
		onshow: (seat: number) => void;
		onpeek: (seat: number) => void;
	}
	let {
		pub,
		seats,
		mats,
		detail,
		name,
		avatar,
		profile,
		isBot,
		online,
		turn,
		status,
		notes,
		pulse,
		shown,
		canOffer,
		onoffer,
		onshow,
		onpeek
	}: Props = $props();
</script>

{#each seats as s, i (s)}
	<SeatTile
		mat={mats[s]}
		name={name(s)}
		avatar={avatar(s)}
		profile={profile(s)}
		bot={isBot(s)}
		online={isBot(s) || online(s)}
		turn={turn(s)}
		status={status(s)}
		over={pub.phase === 'finished'}
		notes={notes(s)}
		pulse={pulse(s)}
		showing={shown === s}
		compact={!detail}
		tut={i === 0 ? 'opp-panel' : undefined}
		action={!detail
			? `Show ${name(s)}'s side of the table`
			: shown === s
				? `Stop showing ${name(s)}'s lots`
				: `Show ${name(s)}'s lots on the board`}
		onclick={() => (detail ? onshow(s) : onpeek(s))}
		actionsWidth={detail ? '4.75rem' : '2.75rem'}
	>
		{#snippet actions()}
			{#if canOffer(s)}
				<button
					class="offer-btn"
					class:edge={!detail}
					data-tut="offer-to:{s}"
					aria-label="Offer {name(s)} a trade"
					onclick={() => onoffer(s)}
				>
					<Icon name="swap" size={detail ? 14 : 16} />{#if detail}Offer{/if}
				</button>
			{/if}
		{/snippet}
		{#snippet contents()}
			{#if pub.tiles[s]?.length}
				<span class="fan" aria-label="{name(s)}'s tiles">
					{#each tileCounts(pub.tiles[s], []) as t (t.trade)}
						<span class="slot"><TradeTile
							trade={t.trade}
							size="sm"
							count={t.total}
							lit={pileLit(spot, pub.tiles[s] ?? [], t.trade, false)}
							dim={!!spot?.active}
						/></span>
					{/each}
				</span>
			{/if}
		{/snippet}
	</SeatTile>
{/each}

<style>
	/*
	 * One row, however many trades: each slot gives way before a tile does, so as the row fills the
	 * tiles overlap like a fanned hand (the next covers the right of the one before) and every
	 * trade keeps its colour in view. The last tile is always whole.
	 */
	.fan {
		display: flex;
		align-items: center;
		height: 2.25rem;
		padding: 0.25rem 0 0 0.25rem;
	}
	.slot {
		position: relative;
		display: flex;
		flex: 0 1 2.4rem;
		min-width: 0.55rem;
	}
	.slot:last-child {
		flex: none;
	}
	.offer-btn {
		display: inline-flex;
		min-height: 2rem;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.5rem;
		border: 1px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 650;
		color: var(--ink);
	}
	/* a compact card's: the card's right end, its full height */
	.offer-btn.edge {
		width: 2.75rem;
		min-height: 2.75rem;
		justify-content: center;
		border-width: 0 0 0 1px;
		border-radius: 0 0.75rem 0.75rem 0;
		padding: 0;
	}
	.offer-btn:hover {
		border-color: var(--accent);
	}
</style>
