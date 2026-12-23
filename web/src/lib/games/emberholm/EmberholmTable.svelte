<!--
	An Emberholm table for one seat, on the shared frame (`TableFrame`, docs/ui-standard.md): the
	rivals along the top (or down the right edge at a five or six player table), your card, hand and
	builds down the side, the island in a sea that fills the rest, and one bar that says what
	happens now and holds its answers. Trades are put together and answered in a see-through panel
	over the sea.

	Hands are hidden: you see your own cards, everyone's card counts, and the cards that came face
	up from the bank.

	Building starts from the board or the Build list (`moves.svelte.ts`, `spots.ts`). Ashfleet
	(`./ashfleet/`) and Tidewild (`./tidewild/`) bring their own controllers; a pick of theirs takes
	the board's taps while it lasts, so this file only wires them together.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import ChoiceTray from '#lib/design/table/ChoiceTray.svelte';
	import { lowSide } from '#lib/design/table/placement.svelte.js';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import type { ActionItem } from '#lib/design/action.js';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import OffersChip from '../OffersChip.svelte';
	import { useStory } from '../story.svelte.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import {
		GOODS,
		RESOURCES,
		ZERO,
		total,
		type Action,
		type Counts,
		type Event,
		type Offer,
		type PrivateView,
		type PublicView
	} from '#lib/engine/emberholm.js';
	import { HELD_LIMIT } from '#lib/engine/ashfleet.js';
	import { gameInfo } from '#lib/engine/index.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { since } from '../events.js';
	import { News } from '../news.svelte.js';
	import { Offers } from '../offers.svelte.js';
	import PlayersPanel from '../PlayersPanel.svelte';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { watchChange } from '../changes.svelte.js';
	import { leftOf } from './actions.js';
	import { Asking } from './asking.svelte.js';
	import { buildRows } from './builds.js';
	import { cardsOf } from './cards.js';
	import { tradeLit } from './lit.js';
	import LogPanel from './LogPanel.svelte';
	import Peek from './Peek.svelte';
	import Sea from './Sea.svelte';
	import Answers from './Answers.svelte';
	import Chooser from './Chooser.svelte';
	import Bank from './Bank.svelte';
	import BuildList from './BuildList.svelte';
	import HandCards from './Hand.svelte';
	import { Hand } from './hand.svelte.js';
	import { heldView, landedOf } from './held.js';
	import HexThumb from './HexThumb.svelte';
	import { partLook } from './looks.js';
	import { goalOf, handLimitOf, matFor } from './mat.js';
	import { Moves } from './moves.svelte.js';
	import { newsOf } from './news.js';
	import OfferList from './OfferList.svelte';
	import ReadCards from './ReadCards.svelte';
	import Reference from './Reference.svelte';
	import Rules from './Rules.svelte';
	import PlayerTile from './PlayerTile.svelte';
	import YourSeat from './YourSeat.svelte';
	import { PACK } from './sounds.js';
	import { isOwn, storyFor, type Scene, type Seen } from './story.js';
	import {
		breakdownRows,
		eventText as eventTextOf,
		lastDoneOf,
		urgency,
		type LogCtx
	} from './table.logic.js';
	import TradeDock from './TradeDock.svelte';
	import { Trade } from './trade.svelte.js';
	import { gameTrend } from './trend.js';
	import { Tutor } from './tutor.svelte.js';
	import { AshUi } from './ashfleet/controller.svelte.js';
	import Guards from './ashfleet/Guards.svelte';
	import { type AshCtx } from './ashfleet/reasons.js';
	import Tracks from './ashfleet/Tracks.svelte';
	import { TideUi } from './tidewild/controller.svelte.js';

	interface Props extends TableProps<Action> {
		/** Ashfleet, on a phone: open on the Cities tab (the design prototype). */
		openCity?: boolean;
	}
	let {
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		home = '/',
		again = null,
		practice = false,
		skins,
		openCity = false
	}: Props = $props();
	const watch = new GameTable<PublicView, PrivateView, Action>(() => ({
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		skins
	}));
	const { name, who } = watch;

	const snap = $derived(rs.snapshot);
	const me = $derived(watch.me);
	const motion = $derived(watch.motion);

	/**
	 * What just happened, told one step at a time (`story.ts`, docs/motion.md). Everything below
	 * draws the table as far as the story has told it: the update it tells (`director.scene`) with
	 * what it hasn't reached yet held back (`heldView`). What you send, and whether the table is
	 * busy, stay live.
	 */
	const story = useStory<Seen>({
		game: 'emberholm',
		motion: () => motion,
		// the bar tells the story, unless it is only your own move landing
		telling: (d) => d.playing && (!isOwn(d.step) || d.scene !== null)
	});
	const director = story.director;
	const live = $derived<Seen>({ pub: watch.pub ?? null, priv: watch.priv ?? null });
	const told = $derived(heldView(director.scene ?? live, director.held));
	const pub = $derived(told.pub);
	const priv = $derived(told.priv);
	/**
	 * What you act with: your real hand, even while a small move of yours is still flying over it
	 * (only the picture waits), so a quick second tap is never refused for a card already yours.
	 */
	const mine = $derived(director.scene ? priv : live.priv);
	/** The table shows the latest update: you can act. A scene being told comes first. */
	const caughtUp = $derived(director.scene === null);
	const legal = $derived(caughtUp ? watch.legal : []);
	const telling = $derived(story.telling);
	const scene = $derived((director.boardPart?.data ?? null) as Scene | null);
	/** The wide layout (`TableFrame`) is in use. */
	let wide = $state(false);
	/** The sea has room for your city tracks (`SeaHud`); if not, they sit in Build. */
	let seaRoomy = $state(false);
	/** The phone sheet's open tab. */
	let tab = $state(untrack(() => (openCity ? 'city' : 'hand')));
	const root = $derived(artRoot('emberholm', watch.art));
	provideArt(() => root);
	const seats = $derived([...Array(pub?.seats ?? rs.players.length).keys()]);
	const phase = $derived(pub?.phase ?? 'laying');
	const settled = $derived(snap?.activity === 'playing' && !rs.busy);
	const myTurn = $derived(!!pub && caughtUp && pub.current === me && phase !== 'over');
	const can = (type: Action['type']) => legal.some((a) => a.type === type);
	const have = $derived<Counts>(priv?.counts ?? ZERO);
	const purse = $derived<Counts>(mine?.counts ?? ZERO);

	const send = watch.play;

	// ---- the Ashfleet expansion ---------------------------------------------------------------

	/** The table plays Ashfleet (expansions are fixed for the whole game). */
	const isAsh = $derived(!!pub?.expansions.includes('ashfleet'));
	const ash = $derived(pub?.ashfleet ?? null);
	/** The goods a hand shows: the resources, and in Ashfleet the commodities too. */
	const goods = $derived<readonly string[]>(isAsh ? GOODS : RESOURCES);
	const ashUi = new AshUi({
		pub: () => pub,
		priv: () => mine,
		legal: () => legal,
		me: () => me,
		send: (a) => void send(a)
	});
	/** The updates you keep until you've read them (`prefs.keepNews`). */
	const news = new News();
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});
	// the pack, and the chime when it's your turn; what happens sounds with its step (`story.ts`)
	useSounds({ packs: [PACK], myTurn: () => myTurn });
	watchChange(
		() => live,
		(prev, now) => {
			if (!now.pub) return;
			const seq = prev?.pub?.seq ?? null;
			if (seq !== null && now.pub.seq < seq) {
				director.skip();
				news.clear();
				return;
			}
			if (!prev?.pub) return;
			const words = { me, who };
			const kept =
				prefs.keepNews && seq !== null
					? newsOf(since(now.pub, seq), prev.pub, now.pub, {
							...words,
							text: eventText,
							look: partLook
						})
					: [];
			director.play(storyFor(prev, now, { ...words, root }), now);
			// the story tells it first
			director.whenShown(() => kept.forEach((item) => news.add(item)));
		}
	);
	/** Your hand's change while a step tells it: how much of each good has landed so far. */
	const landed = $derived(landedOf(director.step?.hold, director.held, me));
	const changeOf = (r: number) =>
		landed[r]
			? { n: landed[r], key: director.index * 100 + landed[r], delay: 0, hold: 2600 }
			: null;

	// ---- the Tidewild expansion -----------------------------------------------------------------

	const isTide = $derived(!!pub?.expansions.includes('tidewild'));
	const tide = $derived(pub?.tidewild ?? null);
	const tideUi = new TideUi({
		pub: () => pub,
		priv: () => mine,
		legal: () => legal,
		me: () => me,
		propose: (a, label, ghost) => moves.propose(a, label, ghost)
	});
	/** The names of the expansions on, for the header. */
	const expansionNames = $derived(
		(pub?.expansions ?? []).map(
			(id) => gameInfo('emberholm')?.expansions?.find((x) => x.id === id)?.name ?? id
		)
	);
	const winPoints = $derived(pub ? goalOf(pub) : 0);

	// ---- moves on the board, your hand, trading (moves.svelte.ts, hand.svelte.ts, trade.svelte.ts)

	const moves = new Moves(
		{
			pub: () => pub,
			priv: () => mine,
			legal: () => legal,
			me: () => me,
			myTurn: () => myTurn,
			busy: () => rs.busy,
			wide: () => wide,
			composing: () => trade.open,
			listGuards: () => (tab = 'city'),
			send: (a) => void send(a)
		},
		ashUi,
		tideUi
	);
	const pending = moves.pending;
	const picking = $derived(moves.picking);
	/** Your hand: discards, development cards, ember-vein picks. */
	const held = new Hand({
		pub: () => pub,
		priv: () => mine,
		legal: () => legal,
		me: () => me,
		myTurn: () => myTurn,
		send: (a) => void send(a)
	});
	const owe = $derived(held.owe);
	const canClaim = $derived(held.canClaim);
	const veinOwed = $derived(held.veinOwed);

	const trade = new Trade({
		pub: () => pub,
		priv: () => mine,
		me: () => me,
		myTurn: () => myTurn,
		busy: () => rs.busy,
		goods: () => goods,
		name,
		send: (a) => void send(a)
	});
	/** Where offers show: the panel over the sea, or a phone's Offers tab (`offers.svelte.ts`). */
	const offers = new Offers<Offer>(trade, () => ({
		wide,
		trading: phase === 'main',
		busy: rs.busy,
		composing: trade.open,
		motion
	}));
	/** Someone turned your offer down: "No thanks" on their card, and its sound. */
	trade.onrefused = (s) => {
		offers.say(s);
		void sfx().playAll([{ id: 'emberholm.refused' }]);
	};
	/** An offer waiting on you opens the phone's Offers tab. */
	$effect(() => {
		if (offers.waitingOn.size) untrack(() => (tab = 'offers'));
	});
	/** An offer card you point at. */
	let pointed = $state<Offer | null>(null);
	/** What a trade would take from your hand, lit on those cards. */
	const lit = $derived(
		tradeLit({
			trade,
			offer: pointed ?? (wide ? offers.open : null),
			waitingOn: offers.waitingOn,
			me
		})
	);

	const tutor = new Tutor(() => ({
		openingCorner: moves.openingCorner,
		mode: moves.mode,
		pending: !!pending.last,
		viewingDev: held.openDev?.dev ?? null,
		tradeOpen: trade.open,
		bank: trade.bank,
		bankGive: trade.bankGive,
		bankTake: trade.bankTake
	}));
	/** On a phone, the tutorial's step opens the tab it is about. */
	$effect(() => {
		const want = tutor.tab;
		if (want) untrack(() => (tab = want));
	});

	const second = $derived(trade.second);

	// ---- the players' mats ----------------------------------------------------------------------

	const mats = $derived(pub ? seats.map((s) => matFor(pub, s, s === me ? priv : null)) : []);
	/** The others, clockwise from you: the order they play after you. */
	const others = $derived(pub ? [...seats.slice(me + 1), ...seats.slice(0, me)] : []);
	/** An opponent's full mat, opened from the strip on phones. */
	let peek = $state<number | null>(null);
	/** What a seat is doing beyond taking its turn. */
	function seatStatus(s: number): string | null {
		if (!pub || phase === 'over') return null;
		if (pub.players[s].discard) return 'Discarding';
		if (watch.waiting.includes(s) && s !== pub.current) return 'Choosing';
		return null;
	}

	// ---- what the prompt says (prompt.ts) and what you can do (actions.ts) ------------------------

	/** Your guard tapped on the board, while it can act. */
	const pickedGuard = $derived(
		ashUi.picked !== null && moves.guards.includes(ashUi.picked)
			? (ash?.guards[ashUi.picked] ?? null)
			: null
	);
	const ashCtx = $derived<AshCtx | null>(
		pub?.ashfleet ? { pub, me, have: purse, busy: rs.busy, myTurn, moves: ashUi.moves } : null
	);
	const asking = new Asking(() => ({
		watch,
		director,
		telling,
		pub,
		me,
		myTurn,
		moves,
		ashUi,
		trade,
		held,
		guard: pickedGuard,
		buildable: actionItems.filter((a) => !a.why).map((a) => a.label),
		heldProgress: priv?.ashfleet?.held.length ?? 0
	}));
	const status = $derived(asking.status);
	const steps = $derived(asking.steps);

	/** Every row of the Build list. While a scene is told, what you can build is what it was before the roll. */
	const actionItems = $derived.by((): ActionItem[] =>
		pub && priv
			? buildRows({
					pub,
					me,
					phase: caughtUp ? phase : 'roll',
					busy: rs.busy,
					have: purse,
					canBuy: can('buy'),
					isTide,
					ash: ashCtx,
					moves,
					ashUi,
					tideUi,
					tutor
				})
			: []
	);

	/** How many of each piece you have left to build. */
	const left = $derived(pub ? leftOf(pub, me, ashCtx) : {});
	/** Your development cards, or Ashfleet's progress cards. */
	const cards = $derived(priv ? cardsOf({ priv, ash: ashCtx, ashUi, held, tutor }) : []);
	const sections = $derived<FrameSection[]>([
		{
			id: 'hand',
			label: wide ? 'Your hand' : 'Hand',
			note: pub ? `${total(have)} cards · ${handLimitOf(pub, me)} max` : undefined,
			// over it, a 7 takes half
			warn:
				pub && total(have) > handLimitOf(pub, me)
					? `${total(have)}/${handLimitOf(pub, me)}`
					: undefined
		},
		{
			id: 'build',
			label: 'Build',
			// folded behind a phone's tab, it says how many you could pay for
			count: wide ? undefined : actionItems.filter((a) => !a.why).length
		},
		...(isAsh && !wide ? [{ id: 'city', label: 'Cities' }] : []),
		...(wide ? [] : [{ id: 'offers', label: 'Offers', count: offers.held }])
	]);

	// ---- the log --------------------------------------------------------------------------------

	const logCtx = $derived<LogCtx>({
		who,
		me,
		isAsh,
		terrain: pub?.terrain ?? [],
		winPoints,
		fleetSteps: ash?.fleetSteps ?? 7
	});
	const eventText = (e: Event) => eventTextOf(e, logCtx);
	const lastDone = $derived(lastDoneOf(pub?.events ?? [], who, eventText));

	// ---- the end -------------------------------------------------------------------------------

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'tampered with the cards'));
	/** The results are put aside to look at the island. */
	let looking = $state(false);
	const breakdown = $derived(pub?.finalPoints ? breakdownRows(pub, seats) : []);

	/** Ashfleet asks something that isn't answered on the board. */
	const ashChooser = $derived(
		!!ashUi.choice || (!!ashUi.ask && (!moves.boardAsk || ashUi.ask.type === 'recruit'))
	);
	/** A pick made off the board is up in the stage's tray. */
	const choosing = $derived(!!held.choosing || veinOwed > 0 || ashChooser);
	/** Five rivals or four: they go down the right edge, where a tall island leaves only sea. */
	const crowded = $derived(others.length > 3);
</script>

{#snippet promptAction()}
	{#if telling}
		<StoryControls
			{director}
			over={!!watch.ending(watch.pub?.outcome ?? [], '')}
			yours={watch.waiting.includes(me)}
		/>
	{:else}<Answers
			{pub}
			{moves}
			{ashUi}
			{tideUi}
			{held}
			{trade}
			{tutor}
			guard={pickedGuard ? ashCtx : null}
			{can}
			{myTurn}
			busy={rs.busy}
			affordable={actionItems.some((a) => !a.why)}
			onresults={ending && looking ? () => (looking = false) : null}
			{name}
			{send}
		/>{/if}
{/snippet}

{#snippet notice()}<StallNotice {watch} />{/snippet}

{#snippet bar({ short }: { wide: boolean; short: boolean })}
	<TurnBar
		slim
		stacked={short}
		headline={status.text}
		hint={asking.hint}
		tone={status.tone}
		seats={!telling && !director.note && status.tone === 'wait' && !pickedGuard
			? watch.waiting
			: []}
		phases={steps}
		urgency={urgency({
			tone: status.tone,
			phase,
			myTurn,
			confirming: !!pending.last || !!picking,
			canClaim,
			busy: rs.busy
		})}
		action={telling || settled || rs.busy || (ending && looking) ? promptAction : undefined}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet head({ short }: { short: boolean })}
	{#if pub && mats[me]}
		<div data-mat-seat={me} data-tut="seat:{me}">
			<YourSeat {watch} {pub} mat={mats[me]} {me} {root} compact={short} />
		</div>
	{/if}
{/snippet}

{#snippet tile(s: number, compact: boolean)}
	{#if pub && mats[s]}
		<PlayerTile
			{watch}
			{pub}
			mat={mats[s]}
			seat={s}
			{root}
			you={s === me}
			{compact}
			few={crowded}
			status={seatStatus(s)}
			say={offers.saying[s] ? 'No thanks' : null}
			notes={s === me ? 0 : trade.offersOf(s).length}
			onopen={() => (peek = s)}
			onoffer={caughtUp && trade.canOffer(s) ? () => trade.start(s) : null}
		/>
	{/if}
{/snippet}

{#snippet opponents({ short }: { wide: boolean; short: boolean })}
	{#each others as s (s)}{@render tile(s, !wide || short)}{/each}
{/snippet}
{#snippet you()}{@render tile(me, true)}{/snippet}

{#snippet offerList()}
	<OfferList
		{offers}
		{trade}
		{me}
		{who}
		players={seats.length}
		busy={rs.busy}
		dense={wide}
		{send}
		onpoint={(o) => (pointed = o)}
		empty={second
			? `A second turn: ${name(pub?.current ?? 0)} trades only with the bank.`
			: phase === 'main'
				? 'No open offers. Only the player whose turn it is trades with others.'
				: 'Trading opens after the roll.'}
	/>
{/snippet}

{#snippet section(id: string)}
	{#if pub && priv && phase !== 'laying'}
		{#if id === 'hand'}
			<HandCards
				goods={goods.length}
				{have}
				owe={caughtUp ? owe : 0}
				discarding={held.discarding}
				busy={rs.busy}
				ondiscard={(r) => held.toggleDiscard(r)}
				change={changeOf}
				lit={(r) => lit.get(r) ?? null}
				{cards}
				cardsLabel={isAsh ? 'Progress cards' : 'Development cards'}
				cardsMax={isAsh ? HELD_LIMIT : null}
			/>
		{:else if id === 'build'}
			<BuildList
				items={actionItems}
				{left}
				have={purse}
				seat={me}
				compact={wide && (isAsh || (lowSide.current && actionItems.length > 5))}
			/>
			{#if ashCtx && wide && !seaRoomy}
				<div class="mt-2"><Tracks ui={ashUi} ctx={ashCtx} {name} list /></div>
			{/if}
		{:else if id === 'city' && ashCtx}
			<Tracks ui={ashUi} ctx={ashCtx} {name} />
			<div class="mt-3"><Guards ui={ashUi} {pub} {me} have={purse} busy={rs.busy} {myTurn} /></div>
		{:else if id === 'offers'}
			{@render offerList()}
		{/if}
	{/if}
{/snippet}

{#snippet dock()}
	{#if offers.chip}
		<OffersChip
			held={offers.held}
			waiting={offers.waitingOn.size > 0}
			onclick={() => (offers.folded = false)}
		/>
	{:else}
		<TradeDock
			{trade}
			goods={goods.length}
			have={purse}
			bank={pub?.bank ?? ZERO}
			{me}
			{myTurn}
			{name}
			{wide}
			busy={rs.busy}
			list={offers.listing ? offerList : null}
			count={offers.held}
			onclose={() => offers.close()}
		/>
	{/if}
{/snippet}

{#snippet tray()}
	{#if pub && priv}
		<ChoiceTray>
			<Chooser
				{held}
				{ashUi}
				ash={ashChooser}
				{pub}
				{priv}
				{me}
				have={purse}
				busy={rs.busy}
				{send}
				{name}
			/>
		</ChoiceTray>
	{/if}
{/snippet}

{#snippet board()}
	{#if pub}
		<Sea
			{pub}
			{watch}
			{director}
			{scene}
			{moves}
			{ashUi}
			{ashCtx}
			{tutor}
			{news}
			{wide}
			{caughtUp}
			bind:roomy={seaRoomy}
			tray={choosing && caughtUp ? tray : undefined}
			dock={offers.dockOpen || offers.chip ? dock : undefined}
		/>
	{:else}
		<div class="min-h-0 flex-1" style:background="var(--eh-sea-2)"></div>
	{/if}
{/snippet}

{#snippet panel(id: string)}
	{#if id === 'players'}
		<PlayersPanel {watch} {seats} />
	{:else}
		<LogPanel events={pub?.events ?? []} text={eventText} />
	{/if}
{/snippet}

{#snippet reference()}
	<Reference
		track={steps}
		seat={me}
		ash={isAsh}
		tide={tide?.scenario ?? null}
		win={tide?.winPoints ?? null}
	/>
	{#if pub}<Bank {pub} goods={goods.length} />{/if}
{/snippet}

{#snippet crest()}
	<HexThumb
		terrain="hills"
		token={8}
		buildings={[{ corner: 1, seat: me, city: true }]}
		size="3rem"
	/>
{/snippet}

{#snippet rules()}<Rules ash={isAsh} tide={isTide} />{/snippet}

<GameShell
	title="Emberholm"
	expansions={expansionNames}
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[{ id: 'log', label: 'Log', icon: 'list' }]}
	{panel}
	{reference}
	{crest}
	{rules}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<MotionLayer {director} />
	<div class="contents eh-frame">
		<TableFrame
			bind:wide
			bind:tab
			roomy
			rivals={crowded ? 'column' : 'row'}
			{opponents}
			{you}
			{head}
			{sections}
			{section}
			{board}
			{bar}
		/>
	</div>

	<ReadCards {pub} {me} have={purse} busy={rs.busy} {myTurn} {held} {ashUi} />

	{#if pub && peek !== null}
		<Peek
			{watch}
			{pub}
			mat={mats[peek]}
			seat={peek}
			{root}
			{trade}
			status={seatStatus(peek)}
			last={lastDone.get(peek) ?? null}
			onclose={() => (peek = null)}
		/>
	{/if}

	{#if ending && !director.playing && !tutor.active && !looking}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			{breakdown}
			trend={pub && gameTrend(pub)}
			look={{ label: 'Look at the island', onclick: () => (looking = true) }}
			rule="First to {winPoints} points on their own turn wins"
			rowLabel="Points from"
			breakdownLabel="where the points came from"
			{home}
			{again}
		/>
	{/if}
</GameShell>

<style>
	/* a phone's sheet: tall enough for the goods with your cards under them, and an offer's answers */
	.eh-frame {
		--frame-sheet: clamp(8rem, 20dvh, 11rem);
	}
</style>
