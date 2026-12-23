<!-- One player's card in the row (or a phone's grid): their points, what they hold, Offer. -->
<script lang="ts">
	import OfferButton from '#lib/design/table/OfferButton.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import type { PublicView } from '#lib/engine/emberholm.js';
	import type { TableWatch } from '../watch.svelte.js';
	import type { matFor } from './mat.js';
	import { paint } from './paint.js';
	import RivalHeld from './RivalHeld.svelte';

	interface Props {
		watch: TableWatch;
		pub: PublicView;
		mat: ReturnType<typeof matFor>;
		seat: number;
		/** The painted set's root. */
		root: string;
		you?: boolean;
		compact: boolean;
		/** Many rivals: only what matters most of what they hold. */
		few: boolean;
		status: string | null;
		/** What they just said ("No thanks"). */
		say?: string | null;
		/** Offers between you two. */
		notes?: number;
		onopen: () => void;
		/** Starts an offer to them, while you may. */
		onoffer?: (() => void) | null;
	}
	let {
		watch,
		pub,
		mat,
		seat,
		root,
		you = false,
		compact,
		few,
		status,
		say = null,
		notes = 0,
		onopen,
		onoffer = null
	}: Props = $props();
	const name = $derived(watch.name(seat));
</script>

<SeatTile
	mat={{
		...mat,
		goal: undefined,
		score: compact ? `${mat.score} pts` : mat.score,
		scoreLabel: compact ? undefined : `of ${mat.goal}`,
		stats: compact
			? [
					{
						id: 'cards',
						label: 'Cards',
						value: pub.players[seat].cards,
						pic: paint.card(root, 'back-resource')
					}
				]
			: []
	}}
	name={you ? 'You' : name}
	points
	{you}
	avatar={watch.avatar(seat)}
	profile={watch.publicProfile(seat)}
	bot={watch.isBot(seat)}
	online={you || watch.isBot(seat) || watch.online(seat)}
	turn={seat === pub.current}
	over={pub.phase === 'over'}
	status={status ?? mat.badges[0] ?? null}
	{say}
	{notes}
	{compact}
	tut="seat:{seat}"
	action="Show {you ? 'your' : `${name}'s`} side of the table"
	onclick={onopen}
	actionsWidth={you ? undefined : compact ? '2.75rem' : '4.75rem'}
>
	{#snippet actions()}
		{#if onoffer}
			<OfferButton {name} {seat} edge={compact} onclick={onoffer} />
		{/if}
	{/snippet}
	{#snippet contents()}<RivalHeld {mat} {pub} {few} />{/snippet}
</SeatTile>
