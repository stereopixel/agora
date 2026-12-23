<!--
	A Quayside table for one seat, in the shared table layout (`design/table/TableFrame.svelte`):
	the other players over the town, your side of the table (your purse, your hand, offers, your
	businesses) in the sidebar or, on phones, in a thumb sheet, and the prompt bar along the bottom.
	The header holds the year; the Talk & log sheet holds the table talk and the deals.

	The state lives by concern next to it: `keeping`, `trade`, `building` (the sealed and open
	choices), `changes` (what just changed), `status` (what the bar says).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { Spotlight, setSpotlight } from '#lib/design/table/spotlight.svelte.js';
	import { offerLights, pileLit, tradeLights } from './lights.js';
	import TradeDock from './TradeDock.svelte';
	import { draftReady } from './OfferForm.svelte';
	import type { TableProps } from '../registry.js';
	import Icon from '#lib/design/Icon.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import PlayerSheet from '#lib/design/table/PlayerSheet.svelte';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import { panelOf } from '#lib/design/table/panel.js';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import { IDENTITY, MAX_SCALE, type PanZoomState } from '#lib/design/table/pan-zoom.js';
	import type { View } from '../fit.js';
	import { matFor } from './mat.js';
	import { qsPic } from './symbols.js';
	import { HAS_PORTRAIT } from './px.js';
	import { framing, TOWN_PORTRAIT, TOWN_WIDE } from './town.js';
	import { lotAct, type Can } from './marks.js';
	import RefusedOffer from './RefusedOffer.svelte';
	import OfferFold from './OfferFold.svelte';
	import { readStored, writeStored } from '#lib/storage.js';
	import { litStyle, seatColour } from '#lib/design/table/seats.js';
	import { yearTrack } from './track.js';
	import { watchChange } from '../changes.svelte.js';
	import MyBusinesses from './MyBusinesses.svelte';
	import TalkPanel from './TalkPanel.svelte';
	import Tray from './Tray.svelte';
	import Opponents from './Opponents.svelte';
	import { bundleText, quarterOf, urgency } from './table.logic.js';
	import { Keeping } from './keeping.svelte.js';
	import { Building } from './building.svelte.js';
	import { Trade } from './trade.svelte.js';
	import { hintOf, statusOf } from './status.js';
	import type { QsView } from './view.js';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import {
		TRADES,
		marks,
		marksShort,
		YEARS,
		type Action,
		type LotState,
		type Offer as OfferT,
		type PrivateView,
		type PublicView
	} from '#lib/engine/quayside.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results, { type BreakdownRow, type Trend } from '#lib/screens/Results.svelte';
	import { moneyTrend, yearRows } from './money.js';
	import Reference from './Reference.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import Board from './Board.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import YearCard from './YearCard.svelte';
	import { newsBetween } from './news.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import ReplayButton from '#lib/design/motion/ReplayButton.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import OffersChip from '../OffersChip.svelte';
	import { useStory } from '../story.svelte.js';
	import {
		heldBusinesses,
		heldLots,
		heldYear,
		landedLots,
		colourAside,
		sceneFor,
		storyFor,
		type Beat
	} from './story.js';
	import { Offers } from '../offers.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { throttle } from '#lib/audio/cue.js';
	import { useSounds } from '../sounds.svelte.js';
	import { cuesFor, PACK } from './sounds.js';
	import TradeTile from './TradeTile.svelte';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';

	type Props = TableProps<Action>;
	let {
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		home = '/',
		again = null,
		practice = false,
		skins
	}: Props = $props();
	const watch = new GameTable<PublicView, PrivateView, Action>(() => ({
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		skins
	}));
	provideArt(() => artRoot('quayside', watch.art));
	const { name, who, isBot, online, avatar, seatSkin } = watch;
	const tutorial = useTutorial();

	const snap = $derived(rs.snapshot);
	const me = $derived(watch.me);
	const motion = $derived(watch.motion);

	/**
	 * What just happened, told one player at a time (`story.ts`, docs/motion.md): the board shows
	 * each lot's old state until its step, and the bar says each step. The table shows what the
	 * story has reached: while a story plays, everything below draws from the update it tells
	 * (`director.scene`), not the latest one, so next year's deeds and prompt wait for the payout.
	 * What you send, and whether the table is busy, stay live.
	 */
	interface Shown {
		pub: PublicView | null;
		priv: PrivateView | null;
		legal: Action[];
	}
	const story = useStory<Shown>({ game: 'quayside', motion: () => motion });
	const director = story.director;
	const live = $derived<Shown>({
		pub: watch.pub,
		priv: watch.priv ?? null,
		legal: watch.legal
	});
	const told = $derived(director.scene ?? live);
	const pub = $derived(told.pub);
	const seats = $derived([...Array(pub?.seats ?? rs.players.length).keys()]);
	const phase = $derived(pub?.phase ?? 'dealing');
	const settled = $derived(snap?.activity === 'playing' && !rs.busy);

	// ---- the table's state, by concern -----------------------------------------------------------

	const view = (): QsView => ({
		pub: pub ?? null,
		priv: told.priv,
		legal: told.legal,
		me,
		busy: rs.busy
	});
	function send(action: Action) {
		trade.settle(action);
		return watch.play(action);
	}
	const keeping = new Keeping(view, send);
	const building = new Building(view, send);
	const trade = new Trade(view, send, name);
	const book = trade.book;

	/** The wide layout (sidebar and strip) is in use: `TableFrame` says. */
	let wide = $state(false);
	/** The phone sheet's open tab. */
	let tab = $state('hand');
	/** Tap a seat (including your own) to highlight its lots & businesses on the board. */
	let shown = $state<number | null>(null);
	/** A player's side of the table, opened from the phone grid. */
	let peek = $state<number | null>(null);

	/** An offer is being made, in the trade dock over the town. */
	const composing = $derived(trade.offering && phase === 'trading' && !rs.busy);

	// ---- offers: one home each (offers.svelte.ts) ----
	const offers = new Offers(trade, () => ({
		wide,
		trading: phase === 'trading',
		busy: rs.busy,
		composing,
		motion
	}));
	let dockH = $state(0);
	/** Whose side the offer form lists. */
	let offerSide = $state<'give' | 'take'>('give');

	/** What a trade touches, lit where it lives: the dock's trade, or an offer card you point at. */
	const spot = setSpotlight(new Spotlight());
	$effect(() => {
		spot.show(
			composing
				? tradeLights({ from: me, ...trade.draft }, me)
				: offers.open
					? offerLights(offers.open, me)
					: []
		);
	});
	const hoverOffer = (o: OfferT | null) => spot.hover(o ? offerLights(o, me) : null);

	/** Your purse in the trade. */
	const purseLit = $derived.by(() => {
		const l = spot.of('money', me);
		return l?.n
			? { seat: l.seat, text: `${l.role === 'give' ? 'Give' : 'Get'} ${marksShort(l.n)}` }
			: null;
	});
	/**
	 * On a phone the camera frames what matters: the lots a story's step is about (`director`), the
	 * lot a tutorial step points at, or the trade's lots above the dock that covers the town's lower part.
	 */
	const focus = $derived.by(() => {
		if (wide) return null;
		const step = director.step;
		// a tutorial step about one lot frames it (docs/tutorials.md)
		const tutLot = /^lot:(\d+)$/.exec(tutorial?.target ?? '')?.[1];
		const lots = step
			? step.focus.flatMap((a) => /data-lot="(\d+)"/.exec(a)?.[1] ?? []).map(Number)
			: tutLot !== undefined
				? [Number(tutLot)]
				: offers.dockOpen
					? spot.all('lot').map((l) => l.id as number)
					: [];
		// a story's step keeps the town around it in view; a trade frames its lots closely
		return step ? framing(activeTown, lots, 1.8, 8) : framing(activeTown, lots, 0.7, dockH + 8);
	});
	/** An offer waiting on you (or one of yours turned down) is brought into view. */
	function showOffers() {
		tab = 'offers';
		offers.show();
	}
	let sheetSet = false;
	$effect(() => {
		if (sheetSet || !pub) return;
		sheetSet = true;
		if (trade.waiting > 0) untrack(showOffers);
	});
	watchChange(
		() => trade.waiting + trade.refused.length,
		(before, now) => {
			if (now > before) showOffers();
		}
	);

	/**
	 * Someone turned your offer down: "No thanks" on their card for a few seconds and the refusal's
	 * sound, besides the stamped card that stays in your Offers (a refusal is never only a toast).
	 */
	trade.onrefused = (s) => {
		offers.say(s);
		void sfx().playAll([{ id: 'quayside.refused' }]);
	};

	// ---- reading the board --------------------------------------------------------------------

	const ownerText = (s: LotState) =>
		s.owner === null ? 'unowned' : s.owner === me ? 'yours' : `${name(s.owner)}'s`;
	function describe(lot: number) {
		const s = pub?.lots[lot] ?? { owner: null, shop: null };
		const plannedTrade = building.planned.get(lot);
		const shop =
			s.shop !== null
				? `${TRADES[s.shop].name} shop`
				: plannedTrade !== undefined
					? `${TRADES[plannedTrade].name} planned${building.can ? ' (tap to take back)' : ', sealed'}`
					: 'empty';
		return `Lot ${lot + 1}, ${quarterOf(lot)}, ${ownerText(s)}, ${shop}`;
	}

	/**
	 * Seats change every game, so the game opens by naming yours: a short aside on your card ("You
	 * are orange this game") the first time this browser sees this table's first year. Your card
	 * keeps the colour's name and your lots wear your picture all game (`YourColour`, `Board`).
	 */
	let namedColour = false;
	$effect(() => {
		if (namedColour || !pub || pub.year !== 0 || pub.phase !== 'keeping') return;
		if (pub.lots.some((l) => l.owner !== null)) return;
		namedColour = true;
		const key = `qs-colour:${rs.code}:${me}`;
		if (readStored(key)) return;
		writeStored(key, '1');
		untrack(() => director.play(colourAside(me, seatColour(me))));
	});
	const tellAs = { name: (s: number) => (s === me ? 'You' : name(s)) };
	/** If you keep updates: the same happenings, queued until you've read them. */
	const news = useDiffNewsFeed({
		view: () => pub ?? null,
		resetWhen: (prev, next) => next.history.length < prev.history.length,
		diff: (prev, next) => newsBetween(prev, next, { who })
	});

	/**
	 * Sounds: the pack loads and the chime plays when the table needs you (`useSounds`); Quayside's
	 * view has no event list, so what else you hear comes from what changed (`cuesFor`). The first
	 * view only sets where "new" starts, so a reload is silent. The income sounds with its beat.
	 */
	const needsMe = $derived(
		phase === 'keeping' ? keeping.can : phase === 'building' ? building.can : false
	);
	useSounds({ packs: [PACK], myTurn: () => needsMe });
	// the live view: each update is told, with the update itself for the table to show meanwhile
	watchChange(
		(): PublicView | null => watch.pub ?? null,
		(prev, now) => {
			if (!now) return;
			const cues = throttle(cuesFor(prev, now, me));
			if (prev && now.year < prev.year) director.skip();
			else {
				// an update that also deals next year tells the year that ended (`sceneFor`)
				const scene = sceneFor(
					prev,
					now,
					untrack(() => live)
				);
				director.play(storyFor(prev, now, { ...tellAs, me }), scene);
			}
			// the year's gong and the fanfare sound once the table shows it
			if (cues.length) director.whenShown(() => void sfx().playAll(cues));
		}
	);

	/** Portrait phone: the 2×3 vertical city when built. */
	const portraitTown = $derived(!wide && HAS_PORTRAIT);
	const activeTown = $derived(portraitTown ? TOWN_PORTRAIT : TOWN_WIDE);
	const panBounds = $derived({ x0: 0, y0: 0, x1: activeTown.width, y1: activeTown.height });
	function initialCamera(base: View): PanZoomState {
		if (!portraitTown) return IDENTITY;
		const coreW = TOWN_PORTRAIT.core.x1 - TOWN_PORTRAIT.core.x0;
		const scale = Math.max(1, Math.min(MAX_SCALE, base.w / coreW));
		return { scale, tx: 0, ty: 0 };
	}

	// ---- the board's taps ----------------------------------------------------------------------

	/** Where you can act: one rule for taps and marks (`marks.ts`). */
	const canAct = $derived<Can | null>(
		pub
			? {
					phase,
					me,
					lots: pub.lots,
					busy: rs.busy,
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
				}
			: null
	);
	const tappable = (lot: number): boolean => !!canAct && lotAct(lot, canAct) !== null;
	function onlot(lot: number) {
		if (!pub) return;
		if (phase === 'keeping') keeping.tapLot(lot);
		else if (phase === 'trading' && composing) trade.addLot(lot);
		else if (phase === 'trading') trade.offerFor(lot);
		else if (phase === 'building') building.tapLot(lot);
	}
	const marked = $derived(
		canAct ? (pub?.lots ?? []).flatMap((_, i) => (lotAct(i, canAct) === 'mark' ? [i] : [])) : []
	);
	const picked = $derived(
		phase === 'keeping'
			? keeping.keptLots
			: composing
				? [...trade.draft.give.lots, ...trade.draft.take.lots]
				: building.lotPick !== null
					? [building.lotPick]
					: []
	);

	// ---- what the bar says ----------------------------------------------------------------------

	const moment = $derived({
		pub: pub ?? null,
		me,
		busy: rs.busy,
		story: director.step,
		note: director.note,
		shared: watch.activityStatus(!!pub, {
			shuffling: phase === 'dealing' ? 'Shuffling the deeds' : 'Shuffling',
			revealing:
				phase === 'dealing'
					? 'Dealing deeds'
					: phase === 'drawing'
						? 'Drawing shop tiles'
						: 'Showing the kept deeds',
			drawing: 'Drawing'
		}),
		name,
		waiting: watch.waiting.map(name),
		canKeep: keeping.can,
		composing,
		offerTo: trade.draft.to === null ? null : name(trade.draft.to),
		pickLine: book.pickLine,
		offersToMe: book.toMe.length,
		canBuild: building.can,
		tradePick: building.tradePick,
		lotPick: building.lotPick,
		planned: building.plan.size
	});
	const status = $derived(statusOf(moment));
	const hint = $derived(hintOf(moment));
	/** The bar's track lights Build & earn only while shops are being built or the year pays. */
	const paying = $derived(/^(build|pay)-/.test(director.step?.id ?? ''));
	const phases = $derived(pub ? yearTrack(phase, paying) : []);

	// ---- the players' mats ----------------------------------------------------------------------

	const mats = $derived(pub ? seats.map((s) => matFor(pub, s, me)) : []);
	/** The others, clockwise from you. */
	const others = $derived(pub ? [...seats.slice(me + 1), ...seats.slice(0, me)] : []);
	function seatStatus(s: number): string | null {
		if (!pub) return null;
		if (phase === 'keeping') return pub.kept[s] ? 'Chosen' : 'Choosing';
		if (phase === 'trading' || phase === 'building') return pub.done[s] ? 'Done' : null;
		return null;
	}
	/**
	 * Ring a seat only when the table waits on it alone (not everyone choosing in secret), and not
	 * while an older update is being told (who the table waits on belongs to the latest one).
	 */
	const waitingOnlyOn = (s: number) =>
		director.scene === null &&
		phase !== 'trading' &&
		watch.waiting.length === 1 &&
		watch.waiting[0] === s;
	const canOffer = (s: number) => phase === 'trading' && s !== me && !rs.busy;
	const toggleShown = (s: number) => (shown = shown === s ? null : s);

	// ---- your side of the table ------------------------------------------------------------------

	const hasBusinesses = $derived((pub?.businesses ?? []).some((b) => b.owner === me));
	/** Your biggest business of each trade: its shops. */
	const biggest = $derived.by(() => {
		const m = new Map<number, number>();
		for (const b of pub?.businesses ?? [])
			if (b.owner === me) m.set(b.trade, Math.max(m.get(b.trade) ?? 0, b.lots.length));
		return m;
	});
	const tilesHeld = $derived(building.tiles.reduce((n, t) => n + t.total, 0));
	const choosingDeeds = $derived(phase === 'keeping' && keeping.dealt.length > 0 && keeping.can);
	const sections = $derived<FrameSection[]>([
		// the game is over: nothing in hand to show
		...(phase === 'finished'
			? []
			: [
					{
						id: 'hand',
						label: choosingDeeds ? 'Your hand' : 'Your tiles',
						note: `${tilesHeld} ${tilesHeld === 1 ? 'tile' : 'tiles'}`
					}
				]),
		// on a phone, for the whole of trading so the tabs never change; wide, they are in the panel
		...(!wide && phase === 'trading'
			? [{ id: 'offers', label: 'Offers', count: trade.waiting + trade.refused.length }]
			: []),
		// wide: your businesses are in your card (`head`), under a rule
		...(hasBusinesses && !wide
			? [
					{
						id: 'shops',
						label: 'Your businesses',
						note: `+${marksShort(pub?.income[me] ?? 0)} a year`
					}
				]
			: [])
	]);

	// ---- log --------------------------------------------------------------------------------------

	const tileTrades = $derived(pub?.tileTrades ?? []);
	const deals = $derived(
		(pub?.deals ?? [])
			.map((d, i) => ({
				key: i,
				year: d.year,
				text: `${who(d.offer.from)} traded ${bundleText(d.offer.give, tileTrades)} to ${who(d.offer.to ?? 0)} for ${bundleText(d.offer.take, tileTrades)}.`
			}))
			.reverse()
	);

	// ---- the end -------------------------------------------------------------------------------

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'tampered with the cards'));
	/** The latest view wants a move from you while an older update is still being told. */
	const yourTurnWaits = $derived(
		director.scene !== null &&
			live.pub !== null &&
			(live.pub.phase === 'keeping' || live.pub.phase === 'building') &&
			live.legal.length > 0
	);
	const breakdown = $derived<BreakdownRow[]>(pub ? yearRows(pub) : []);
	/** Everyone's money year by year, drawn on the results (shown once the game is over). */
	const trend = $derived<Trend | null>(pub?.phase === 'finished' ? moneyTrend(pub) : null);
	/** Shops of each trade on the board. */
	const built = $derived(
		TRADES.map((t) => (pub?.lots ?? []).filter((l) => l.shop === t.id).length)
	);

	$effect(() => {
		if (!tutorial?.active) return;
		const draft = trade.draft;
		const tradeOfCard = (c: number) => pub?.tileTrades.find(([id]) => id === c)?.[1] ?? -1;
		const snapDraft = {
			keptLots: keeping.keptLots,
			offering: trade.offering,
			offerTo: draft.to,
			offerSide,
			offerGiveLots: [...draft.give.lots],
			offerGiveTrades: draft.give.tiles.map(tradeOfCard).filter((t) => t >= 0),
			offerGiveMoney: draft.give.money,
			offerTakeLots: [...draft.take.lots],
			offerTakeTrades: draft.take.tiles.map(tradeOfCard).filter((t) => t >= 0),
			tradePick: building.tradePick,
			planned: building.plan.items.map((p) => ({ lot: p.lot, trade: p.trade })),
			counting: director.playing
		};
		untrack(() => tutorial.reportDraft(snapDraft));
	});
</script>

<!-- pointing at an offer lights what it moves; its answers are the same wherever it shows -->
{#snippet offer(o: OfferT, fold: { open: boolean; ontoggle: () => void } | null)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="contents"
		onpointerenter={() => hoverOffer(o)}
		onpointerleave={() => hoverOffer(null)}
		onfocusin={() => hoverOffer(o)}
		onfocusout={() => hoverOffer(null)}
	>
		<OfferFold
			offer={o}
			pub={pub!}
			{me}
			{who}
			open={fold?.open ?? true}
			ontoggle={fold?.ontoggle}
			dense={wide}
			waiting={offers.waitingOn.has(o.id)}
			busy={rs.busy}
			valid={trade.valid(o)}
			cannot={trade.cannot(o)}
			onaccept={() => trade.accept(o)}
			ondecline={() => send({ type: 'decline', id: o.id })}
			oncounter={() => trade.counter(o)}
			onwithdraw={() => send({ type: 'withdraw', id: o.id })}
			onchoose={(seat) => send({ type: 'choose', id: o.id, seat })}
			onbackout={() => send({ type: 'decline', id: o.id })}
		/>
	</div>
{/snippet}

{#snippet offerList()}
	<!-- every offer folded to what it moves; the open one shows its answers -->
	<div class="flex flex-col gap-2">
		{#each offers.listed as o (o.id)}
			{@render offer(o, { open: o.id === offers.open?.id, ontoggle: () => offers.toggle(o) })}
		{/each}
		{#each trade.refused as r (r.offer.id)}
			<RefusedOffer
				offer={r.offer}
				pub={pub!}
				{me}
				{who}
				busy={rs.busy}
				onagain={() => trade.again(r.offer)}
				ondismiss={() => trade.dismiss(r.offer.id)}
			/>
		{/each}
		{#if !offers.held}
			<p class="text-sm text-ink-soft">
				{phase === 'trading'
					? 'No offers yet. Make one from the bar, with Offer by a player, or by tapping a lot.'
					: 'Offers are made while trading.'}
			</p>
		{/if}
	</div>
{/snippet}

{#snippet panel(_id: string)}
	<TalkPanel
		{pub}
		{me}
		{seats}
		{phase}
		busy={rs.busy}
		{motion}
		{watch}
		turnedDown={trade.turnedDown}
		{deals}
		{who}
		onoffer={(o) => trade.again(o)}
		onsay={(text) => send({ type: 'say', text })}
	/>
{/snippet}

{#snippet reference()}
	<Reference players={pub?.seats ?? seats.length} year={pub?.year ?? 0} {phase} {built} />
{/snippet}

{#snippet crest()}
	<TradeTile trade={0} size="md" />
{/snippet}

{#snippet rules()}
	<HowToPlay seats={pub?.seats ?? seats.length} />
{/snippet}

{#snippet notice()}
	<StallNotice {watch} />
{/snippet}

{#snippet yearPill()}
	<YearCard year={heldYear(pub?.year ?? 0, director.held)} years={pub?.years ?? YEARS} />
{/snippet}

{#snippet promptAction()}
	{#if director.playing}
		<StoryControls {director} over={!!ending} yours={yourTurnWaits} />
	{:else}
		<div class="flex items-center gap-2">
			{#if director.last && motion}
				<ReplayButton {director} />
			{/if}
			{@render gameAction()}
		</div>
	{/if}
{/snippet}

{#snippet gameAction()}
	{#if phase === 'keeping' && keeping.can}
		<StagedActions
			label={`Keep ${keeping.staged.size}/${pub?.keep}`}
			disabled={keeping.staged.size !== pub?.keep || rs.busy}
			onconfirm={() => keeping.send()}
			onundo={keeping.staged.size ? () => keeping.staged.undo() : null}
		/>
	{:else if phase === 'building' && building.can}
		<StagedActions
			label={building.plan.size ? 'Done' : 'Build nothing'}
			disabled={rs.busy}
			onconfirm={() => building.send()}
			onundo={building.plan.size || building.picking ? () => building.undo() : null}
		/>
	{:else if composing}
		<!-- sending is in the offer itself (the dock's foot) -->
	{:else if phase === 'trading' && !trade.done}
		<div class="flex items-center gap-2">
			<button
				class="btn-ghost h-11 min-w-11 justify-center px-3"
				disabled={rs.busy}
				onclick={() => trade.start()}
			>
				<Icon name="swap" size={16} /><span class="@max-md:sr-only">Make an offer</span>
			</button>
			<PromptAction
				label="Done"
				tut="trading-done"
				disabled={rs.busy}
				onclick={() => send({ type: 'done' })}
			/>
		</div>
	{/if}
{/snippet}

{#snippet bar({ short }: { wide: boolean; short: boolean })}
	<TurnBar
		stacked={short}
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!director.playing && !director.note && status.tone === 'wait' ? watch.waiting : []}
		{phases}
		urgency={director.playing
			? undefined
			: urgency({
					tone: status.tone,
					phase,
					offerWaiting: !composing && trade.waiting > 0,
					lastOne: watch.waiting.length === 1 && watch.waiting[0] === me,
					busy: rs.busy
				})}
		action={director.playing || settled || rs.busy ? promptAction : undefined}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet head({ short }: { short: boolean })}
	{#if mats[me]}
		<div data-mat-seat={me} data-tut="me-panel">
			<YourCard
				{...panelOf(mats[me])}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				compact={short}
				portrait={qsPic('lot', me)}
				turn={needsMe}
				onshow={() => toggleShown(me)}
				showing={shown === me}
			>
				{#snippet note()}
					<span class="a-year num">+{marksShort(pub?.income[me] ?? 0)}/yr</span>
				{/snippet}
				{#snippet under()}
					<!-- the line keeps its height, so a trade's tag moves nothing -->
					<small aria-hidden="true">&nbsp;</small>
					{#if purseLit}<span class="moves spot-tag" style={litStyle(purseLit.seat)}>
							{purseLit.text}
						</span>{/if}
				{/snippet}
				{#if hasBusinesses}
					<div data-tut="my-businesses"><MyBusinesses {pub} {me} titled /></div>
				{/if}
			</YourCard>
		</div>
	{/if}
{/snippet}

{#snippet you()}
	{#if mats[me]}
		<SeatTile
			mat={mats[me]}
			name="You"
			avatar={avatar(me)}
			profile={watch.publicProfile(me)}
			you
			turn={needsMe}
			status={seatStatus(me)}
			over={phase === 'finished'}
			showing={shown === me}
			compact
			tut="me-panel"
			action={shown === me ? 'Stop showing your lots' : 'Show your lots on the board'}
			onclick={() => toggleShown(me)}
		/>
	{/if}
{/snippet}

{#snippet opponents({ short }: { wide: boolean; short: boolean })}
	{#if pub}
		<Opponents
			{pub}
			seats={others}
			{mats}
			detail={wide && !short}
			{name}
			{avatar}
			profile={watch.publicProfile}
			{isBot}
			{online}
			turn={waitingOnlyOn}
			status={seatStatus}
			say={(s) => (offers.saying[s] ? 'No thanks' : null)}
			notes={(s) => trade.between(s).length}
			{shown}
			{canOffer}
			onoffer={(s) => trade.start({ to: s })}
			onshow={toggleShown}
			onpeek={(s) => (peek = s)}
		/>
	{/if}
{/snippet}

{#snippet section(id: string)}
	{#if id === 'hand'}
		<Tray
			showDeeds={choosingDeeds}
			showTiles={!!pub && phase !== 'finished'}
			dealt={keeping.dealt}
			isKept={(card) => keeping.staged.has(card)}
			tiles={building.tiles}
			tradePick={building.tradePick}
			canBuild={building.can}
			busy={rs.busy}
			{quarterOf}
			ontoggleDeed={(card) => keeping.toggle(card)}
			onpickTrade={(t) => building.pickTrade(t)}
			lit={(t) => pileLit(spot, pub?.tiles[me] ?? [], t, true)}
			dim={spot.active}
			yours={(t) => biggest.get(t) ?? 0}
		/>
	{:else if id === 'offers'}
		{@render offerList()}
	{:else if id === 'shops' && pub}
		<div data-tut="my-businesses"><MyBusinesses {pub} {me} /></div>
	{/if}
{/snippet}

{#snippet dock()}
	{#if pub && offers.chip}
		<OffersChip
			held={offers.held}
			waiting={trade.waiting > 0}
			onclick={() => (offers.folded = false)}
		/>
	{:else if pub}
		<TradeDock
			list={offers.listing ? offerList : null}
			count={offers.held}
			{pub}
			{me}
			{name}
			{wide}
			bind:draft={trade.draft}
			bind:side={offerSide}
			send={{
				label: trade.draft.to === null ? 'Send to anyone' : `Send to ${name(trade.draft.to)}`,
				disabled: rs.busy || !pub || !draftReady(trade.draft, pub.money[me]),
				onclick: () => trade.send(trade.draft)
			}}
			onclose={() => offers.close()}
			bind:height={dockH}
		/>
	{/if}
{/snippet}

{#snippet townBoard(room: StageRoom, transformView?: (base: View) => View)}
	{#if pub}
		<Board
			{seatSkin}
			lots={heldLots(pub.lots, director.held)}
			businesses={heldBusinesses(pub.businesses, director.held)}
			{marked}
			{picked}
			planned={building.planned}
			fresh={landedLots(director.landed)}
			{tappable}
			{onlot}
			{describe}
			highlightSeat={shown}
			{me}
			myAvatar={avatar(me)}
			myName={name(me)}
			beat={director.boardPart
				? { id: director.boardPart.id, beat: director.boardPart.data as Beat }
				: null}
			sea={room}
			portrait={portraitTown}
			{transformView}
			class="h-full w-full"
		/>
	{/if}
{/snippet}

{#snippet board()}
	<div class="qs-stage flex min-h-0 flex-1 flex-col">
		<Stage {news} dock={offers.dockOpen || offers.chip ? dock : undefined}>
			{#snippet children(room: StageRoom)}
				<PanZoom
					{room}
					of="the town"
					bounds={panBounds}
					initial={initialCamera}
					resetKey={portraitTown}
					{focus}
					still={wide}
					buttons={false}
					children={townBoard}
				/>
			{/snippet}
		</Stage>
	</div>
{/snippet}

<GameShell
	title="Quayside"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[{ id: 'table', label: 'Talk & log', icon: 'list' }]}
	{panel}
	{reference}
	{crest}
	{rules}
	phase={yearPill}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<TableFrame bind:wide bind:tab {opponents} {you} {head} {sections} {section} {board} {bar} />

	{#if pub && peek !== null}
		{@const s = peek}
		<Sheet
			bind:open={() => peek !== null, (v) => (peek = v ? peek : null)}
			title={name(s)}
			size="l"
			glass
		>
			<PlayerSheet
				mat={mats[s]}
				name={name(s)}
				avatar={avatar(s)}
				bot={isBot(s)}
				online={isBot(s) || online(s)}
				status={seatStatus(s)}
				contentsLabel="Tiles"
			>
				{#snippet contents()}
					{#if pub?.tiles[s]?.length}
						<span class="flex flex-wrap gap-1" aria-label="{who(s)}'s tiles">
							{#each pub.tiles[s] as t (t.card)}
								{#if t.trade !== null}<TradeTile trade={t.trade} size="sm" />{/if}
							{/each}
						</span>
					{/if}
				{/snippet}
				{#each trade.between(s) as o (o.id)}{@render offer(o, null)}{/each}
			</PlayerSheet>
			<div class="mt-3 flex gap-2">
				<button
					class="btn-ghost h-11 flex-1 justify-center"
					onclick={() => {
						toggleShown(s);
						peek = null;
					}}
				>
					{shown === s ? 'Clear highlight' : 'Show on map'}
				</button>
				{#if canOffer(s)}
					<button
						class="btn-accent h-11 flex-1 justify-center"
						data-tut="offer-to:{s}"
						onclick={() => {
							peek = null;
							trade.start({ to: s });
						}}
					>
						<Icon name="swap" size={16} /> Offer
					</button>
				{/if}
			</div>
		</Sheet>
	{/if}

	{#if ending && !director.playing && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			{breakdown}
			{trend}
			breakdownLabel="income each year"
			rule="Most money wins; then most shops"
			format={marks}
			rowLabel="Year"
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>

<style>
	/* on your card: a year's income by your name, and what a trade moves under your money */
	.a-year {
		flex: none;
		font-size: 0.85rem;
		font-weight: 750;
		color: var(--on-plate-good);
	}
	.moves {
		position: absolute;
		right: 0;
		bottom: 0;
		padding: 0.05rem 0.35rem;
		font-size: 0.68rem;
		line-height: 1.2;
		white-space: nowrap;
	}
	/* the whole board region is town: the board draws it, and this carries its streets round it */
	.qs-stage {
		--table: var(--qs-street);
		--table-2: var(--qs-street);
		--on-table: var(--qs-street-ink);
		--on-table-soft: var(--qs-street-ink);
		background: var(--qs-street);
		color: var(--ink);
	}
</style>
