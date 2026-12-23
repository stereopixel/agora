<!--
	The stage: the town filling the whole board region, where you tap your deeds, plan shops and pick
	lots for a trade. On a phone the camera goes to what matters (`camera.ts`).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Director } from '#lib/design/motion/director.svelte.js';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import type { Spotlight } from '#lib/design/table/spotlight.svelte.js';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import type { PublicView } from '#lib/engine/quayside.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import type { View } from '../fit.js';
	import type { News } from '../news.svelte.js';
	import type { GameTable } from '../table.svelte.js';
	import Board from './Board.svelte';
	import type { Building } from './building.svelte.js';
	import { focusOf, IDENTITY, openingView } from './camera.js';
	import type { Keeping } from './keeping.svelte.js';
	import { lotAct, type Can } from './marks.js';
	import { HAS_PORTRAIT } from './px.js';
	import { heldBusinesses, heldLots, landedLots, type Beat, type Shown } from './story.js';
	import { lotLabel } from './table.logic.js';
	import { TOWN_PORTRAIT, TOWN_WIDE } from './town.js';
	import type { Trade } from './trade.svelte.js';

	interface Props {
		pub: PublicView;
		watch: Pick<GameTable<unknown, unknown, unknown>, 'me' | 'rs' | 'name' | 'avatar' | 'seatSkin'>;
		director: Director<Shown>;
		keeping: Keeping;
		building: Building;
		trade: Trade;
		spot: Spotlight;
		news: News;
		wide: boolean;
		/** An offer is being made, and whose side its form lists. */
		composing: boolean;
		offerSide: 'give' | 'take';
		/** The seat whose lots are lit. */
		shown: number | null;
		/** The trade panel is open: a phone's camera frames the trade's lots above it. */
		framed: boolean;
		/** The panel's height. */
		under: number;
		dock?: Snippet;
	}
	let {
		pub,
		watch,
		director,
		keeping,
		building,
		trade,
		spot,
		news,
		wide,
		composing,
		offerSide,
		shown,
		framed,
		under,
		dock
	}: Props = $props();
	const { me, name } = $derived(watch);
	const busy = $derived(watch.rs.busy);
	const tutorial = useTutorial();

	/** Portrait phone: the 2×3 vertical city when built. */
	const portrait = $derived(!wide && HAS_PORTRAIT);
	const town = $derived(portrait ? TOWN_PORTRAIT : TOWN_WIDE);
	const focus = $derived(
		wide
			? null
			: focusOf({
					town,
					step: director.step?.focus ?? null,
					tutorial: tutorial?.target ?? null,
					trade: framed ? spot.all('lot').map((l) => l.id as number) : [],
					under
				})
	);

	/** Where you can act: one rule for taps and marks (`marks.ts`). */
	const can = $derived<Can>({
		phase: pub.phase,
		me,
		lots: pub.lots,
		busy,
		keeping: { can: keeping.can, lots: keeping.lots },
		building: {
			can: building.can,
			empty: building.empty,
			planned: building.planned,
			tradePick: building.tradePick,
			targets: building.targets
		},
		offer: composing
			? {
					side: offerSide,
					to: trade.draft.to,
					give: trade.draft.give.lots,
					take: trade.draft.take.lots
				}
			: null
	});
	const marked = $derived(pub.lots.flatMap((_, i) => (lotAct(i, can) === 'mark' ? [i] : [])));
	const picked = $derived(
		pub.phase === 'keeping'
			? keeping.keptLots
			: composing
				? [...trade.draft.give.lots, ...trade.draft.take.lots]
				: building.lotPick !== null
					? [building.lotPick]
					: []
	);
	function onlot(lot: number) {
		if (pub.phase === 'keeping') keeping.tapLot(lot);
		else if (pub.phase === 'trading' && composing) trade.addLot(lot);
		else if (pub.phase === 'trading') trade.offerFor(lot);
		else if (pub.phase === 'building') building.tapLot(lot);
	}
	const describe = (lot: number) =>
		lotLabel(lot, pub.lots[lot], {
			me,
			name,
			planned: building.planned.get(lot),
			open: building.can
		});
</script>

{#snippet board(room: StageRoom, transformView?: (base: View) => View)}
	<Board
		seatSkin={watch.seatSkin}
		lots={heldLots(pub.lots, director.held)}
		businesses={heldBusinesses(pub.businesses, director.held)}
		{marked}
		{picked}
		planned={building.planned}
		fresh={landedLots(director.landed)}
		tappable={(lot) => lotAct(lot, can) !== null}
		{onlot}
		{describe}
		highlightSeat={shown}
		{me}
		myAvatar={watch.avatar(me)}
		myName={name(me)}
		beat={director.boardPart
			? { id: director.boardPart.id, beat: director.boardPart.data as Beat }
			: null}
		sea={room}
		{portrait}
		{transformView}
		class="h-full w-full"
	/>
{/snippet}

<div class="stage flex min-h-0 flex-1 flex-col">
	<Stage {news} {dock}>
		{#snippet children(room: StageRoom)}
			<PanZoom
				{room}
				of="the town"
				bounds={{ x0: 0, y0: 0, x1: town.width, y1: town.height }}
				initial={(base) => (portrait ? openingView(base) : IDENTITY)}
				resetKey={portrait}
				{focus}
				still={wide}
				buttons={false}
				children={board}
			/>
		{/snippet}
	</Stage>
</div>

<style>
	/* the whole board region is town: the board draws it, and this carries its streets round it */
	.stage {
		--table: var(--qs-street);
		--on-table: var(--qs-street-ink);
		--on-table-soft: var(--qs-street-ink);
		background: var(--qs-street);
		color: var(--ink);
	}
</style>
