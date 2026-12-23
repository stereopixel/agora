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
	import Icon from '#lib/design/Icon.svelte';
	import PlayerSheet from '#lib/design/table/PlayerSheet.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import ChoiceTray from '#lib/design/table/ChoiceTray.svelte';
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
		DEV_NAMES,
		GOODS,
		RESOURCES,
		ZERO,
		mapOf,
		total,
		type Action,
		type Counts,
		type Event,
		type Offer,
		type PrivateView,
		type PublicView
	} from '#lib/engine/emberholm.js';
	import { HELD_LIMIT, PROGRESS_NAMES, TRACK_NAMES } from '#lib/engine/ashfleet.js';
	import { gameInfo } from '#lib/engine/index.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { since } from '../events.js';
	import type { KeepOut, View } from '../fit.js';
	import { News } from '../news.svelte.js';
	import { Offers } from '../offers.svelte.js';
	import PlayersPanel from '../PlayersPanel.svelte';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { watchChange } from '../changes.svelte.js';
	import { list, wait, work, type Status } from '../watch.svelte.js';
	import { actionItems as itemsOf, leftOf } from './actions.js';
	import Answers from './Answers.svelte';
	import Chooser from './Chooser.svelte';
	import Bank from './Bank.svelte';
	import Board from './Board.svelte';
	import type { Geometry } from './Board.types.js';
	import BuildList from './BuildList.svelte';
	import { guardName } from './explain.js';
	import HandCards, { type HeldCard } from './Hand.svelte';
	import { Hand } from './hand.svelte.js';
	import { heldView, landedOf } from './held.js';
	import HexThumb from './HexThumb.svelte';
	import { partLook } from './looks.js';
	import { goalOf, handLimitOf, matFor } from './mat.js';
	import { Moves } from './moves.svelte.js';
	import { newsOf } from './news.js';
	import OfferList from './OfferList.svelte';
	import { DEV_ART } from './panel.js';
	import { hintOf, statusOf, stepsOf, type PromptCtx } from './prompt.js';
	import { piecePicFor } from './panel.js';
	import ReadCards from './ReadCards.svelte';
	import Reference from './Reference.svelte';
	import { gateOf, rollKeyOf, rollLabel } from './roll.js';
	import Rules from './Rules.svelte';
	import SceneView from './SceneView.svelte';
	import PlayerTile from './PlayerTile.svelte';
	import YourSeat from './YourSeat.svelte';
	import SeaHud from './SeaHud.svelte';
	import { PACK } from './sounds.js';
	import { readyGuards } from './marks.js';
	import StoryMarks from './StoryMarks.svelte';
	import { isOwn, storyFor, type Scene, type Seen } from './story.js';
	import {
		ASK_WAITING,
		askTurn,
		breakdownRows,
		eventText as eventTextOf,
		lastDoneOf,
		urgency,
		type LogCtx
	} from './table.logic.js';
	import type { TableUi } from './table-ui.js';
	import TradeDock from './TradeDock.svelte';
	import { Trade } from './trade.svelte.js';
	import { gameTrend } from './trend.js';
	import { Tutor } from './tutor.svelte.js';
	import YourBadges from './YourBadges.svelte';
	import { AshUi } from './ashfleet/controller.svelte.js';
	import Guards from './ashfleet/Guards.svelte';
	import { ashNote } from './ashfleet/note.js';
	import { cardWhy, palisadeWhy, raiseWhy, type AshCtx } from './ashfleet/reasons.js';
	import Tracks from './ashfleet/Tracks.svelte';
	import { TideUi } from './tidewild/controller.svelte.js';
	import SeaLayer from './tidewild/SeaLayer.svelte';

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
	const { name, who, isBot, online, avatar } = watch;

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
	const main = $derived(moves.main);
	const picking = $derived(moves.picking);
	const opening = $derived(moves.opening);
	const routeChoice = $derived(moves.routeChoice);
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
	const lit = $derived.by(() => {
		const out = new Map<number, { seat: number; text: string }>();
		const mark = (counts: readonly number[], seat: number) =>
			counts.forEach((n, r) => n && out.set(r, { seat, text: `Give ${n}` }));
		if (trade.open) {
			if (!trade.bank) mark(trade.give, trade.partner ?? me);
			else if (trade.bankGive !== null)
				out.set(trade.bankGive, { seat: me, text: `Give ${trade.ratios[trade.bankGive]}` });
			return out;
		}
		const o = pointed ?? (wide ? offers.open : null);
		if (o && o.from === me) mark(o.gives, o.to ?? me);
		else if (o && (o.to === me || (o.to === null && offers.waitingOn.has(o.id))))
			mark(o.want, o.from);
		return out;
	});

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

	const book = trade.book;
	const second = $derived(trade.second);
	const lastRoll = $derived(pub?.dice ? pub.dice[0] + pub.dice[1] : null);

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
	const waitNames = $derived(watch.waiting.map(name));
	/** A7: what the table waits on in Ashfleet, for you or for others. */
	function ashStatus(others: string): Status {
		const a = ashUi.ask;
		if (a) return askTurn(a, name);
		const what = ash?.ask?.type;
		return wait(`Waiting for ${others} ${ASK_WAITING[what ?? ''] ?? ''}`.trim());
	}
	const promptCtx = $derived.by((): PromptCtx | null => {
		if (!pub) return null;
		const others = list(waitNames);
		return {
			pub,
			me,
			myTurn,
			busy: rs.busy,
			isAsh,
			isTide,
			second,
			pending: pending.last?.label ?? null,
			picking: picking?.prompt ?? null,
			opening,
			openingCorner: moves.openingCorner,
			routeChoice,
			seaRoute: moves.seaRoute,
			mode: moves.mode,
			guard: pickedGuard
				? {
						name: guardName(pickedGuard.rank, pickedGuard.active).toLowerCase(),
						active: pickedGuard.active,
						idle: !readyGuards(ashUi.moves).includes(ashUi.picked!)
					}
				: null,
			composing: trade.open,
			buildable: actionItems.filter((a) => !a.why).map((a) => a.label),
			canClaim,
			owe,
			handLimit: handLimitOf(pub, me),
			robberPicking: moves.robberHex !== null,
			veinOwed,
			toMe: book.toMe.length,
			toMeByName: book.toMe.some((o) => o.to === me),
			pickLine: book.pickLine,
			heldProgress: priv?.ashfleet?.held.length ?? 0,
			others,
			name,
			ashStatus: () => ashStatus(others)
		};
	});
	const steps = $derived(promptCtx ? stepsOf(promptCtx) : []);
	const prompt = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			shuffling: phase === 'laying' ? 'Shuffling the development cards' : 'Shuffling a hand',
			revealing: phase === 'laying' ? 'Dealing' : 'Showing cards',
			drawing: phase === 'laying' ? 'Laying out the island' : 'Rolling'
		});
		if (shared || !promptCtx) return shared ?? work('Setting up the table');
		return statusOf(promptCtx);
	});
	/** The bar: the story's step while one is told, else what the table needs now. */
	const status = $derived.by((): Status => {
		if (telling && director.step) return wait(director.step.title);
		return director.note && prompt.tone !== 'turn' ? wait(director.note) : prompt;
	});
	const hint = $derived.by(() => {
		if (telling && director.step) return director.step.sub ?? '';
		if (director.note) return prompt.tone === 'turn' ? director.note : '';
		return promptCtx ? hintOf(promptCtx) : '';
	});

	const actionItems = $derived.by((): ActionItem[] => {
		if (!pub || !priv) return [];
		const goal = tide?.goal;
		const solo = (keep: TableUi | null, go: () => void) => () => (moves.solo(keep), go());
		return itemsOf({
			// while a scene is told, what you can build is what it was before the roll
			phase: caughtUp ? phase : 'roll',
			myTurn: pub.current === me && phase !== 'over',
			main,
			busy: rs.busy,
			have: purse,
			canBuy: can('buy'),
			isAsh,
			isTide,
			mode: moves.mode,
			targets: (m) => moves.targetsFor(m),
			startMode: (m) => tutor.guard('mode', m, () => moves.startMode(m)),
			buy: () => tutor.guard('buy', true, () => moves.buy(), true),
			ash: ashCtx && {
				raise: { why: raiseWhy(ashCtx), go: solo(ashUi, () => ashUi.raise()) },
				palisade: { why: palisadeWhy(ashCtx), go: solo(ashUi, () => ashUi.palisade()) },
				raising: ashUi.target?.kind === 'raise',
				placing: ashUi.target?.kind === 'palisade'
			},
			tide: isTide
				? {
						canShip: tideUi.canShip,
						canMove: tideUi.movable.length > 0,
						canWork: tideUi.canWork,
						raidable: tideUi.raidHexes.length > 0,
						goal: goal?.goal === 'works' || goal?.goal === 'keeps' ? goal.goal : null,
						raided: goal?.goal === 'keeps' ? !!goal.raided : false,
						target: tideUi.target?.kind ?? null,
						ship: solo(tideUi, () => tideUi.ship()),
						move: solo(tideUi, () => tideUi.move()),
						work: solo(null, () => tideUi.work()),
						raid: solo(tideUi, () => tideUi.raid())
					}
				: null
		});
	});

	/** How many of each piece you have left to build. */
	const left = $derived(pub ? leftOf(pub, me, ashCtx) : {});
	/** Your development cards, or Ashfleet's progress cards. */
	const cards = $derived.by((): HeldCard[] => {
		if (!priv) return [];
		if (ashCtx)
			return (priv.ashfleet?.held ?? []).map((h) => {
				const kind = h.kind;
				return {
					id: h.card,
					art: kind ?? 'back-science',
					name: kind ? PROGRESS_NAMES[kind] : '?',
					play: !cardWhy(ashCtx, h.card, kind),
					onopen: kind ? () => (ashUi.viewing = { card: h.card, kind }) : undefined
				};
			});
		return priv.devs.map((d) => ({
			id: d.card,
			art: d.dev ? DEV_ART[d.dev] : 'back',
			name: d.dev ? DEV_NAMES[d.dev] : '?',
			play: held.playable(d),
			fresh: d.fresh,
			tut: d.dev ? `dev:${d.dev}` : undefined,
			onopen: d.dev ? () => tutor.guard('dev', d.dev!, () => (held.viewingDev = d.card)) : undefined
		}));
	});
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
	const log = $derived(
		(pub?.events ?? [])
			.map((e, i) => ({ key: i, text: eventText(e) }))
			.filter((x) => x.text)
			.reverse()
			.slice(0, 40)
	);

	// ---- the end -------------------------------------------------------------------------------

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'tampered with the cards'));
	/** The results are put aside to look at the island. */
	let looking = $state(false);
	const breakdown = $derived(pub?.finalPoints ? breakdownRows(pub, seats) : []);

	/** What floats in the sea's corners. */
	let hud = $state<KeepOut[]>([]);
	/** The dice are tumbling over the board: the ones beside it wait for them to land. */
	const tumbling = $derived(scene?.kind === 'roll' && director.held.has('dice'));
	const gate = $derived(gateOf(pub ?? null));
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
		{hint}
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
			<BuildList items={actionItems} {left} have={purse} seat={me} compact={isAsh && wide} />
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

{#snippet overBoard()}
	<span class="bank" data-bank></span>
	{#if director.boardPart && scene}
		{#key director.boardPart.id}
			<SceneView {scene} {me} {who} {name} pace={director.pace} />
		{/key}
	{/if}
{/snippet}

{#snippet pieces(geo: Geometry)}
	{#if pub}
		<YourBadges {geo} buildings={pub.buildings} {me} avatar={avatar(me)} />
		{#key director.boardPart?.id}<StoryMarks {geo} {scene} pace={director.pace} />{/key}
		{#if tide}<SeaLayer {geo} ghost={pending.last?.ghost ?? null} />{/if}
	{/if}
{/snippet}

{#snippet island(room: StageRoom, transformView?: (base: View) => View)}
	{#if pub && pub.terrain.length}
		<Board
			map={mapOf(pub)}
			terrain={pub.terrain}
			tokens={pub.tokens}
			landings={pub.landings}
			robber={pub.robber}
			buildings={pub.buildings}
			roads={pub.roads}
			{ash}
			{tide}
			corners={tutor.only('corner', moves.corners)}
			sides={tutor.only('side', moves.sides)}
			hexes={tutor.only('hex', moves.hexes)}
			quiet={caughtUp ? moves.guards : []}
			ready={caughtUp ? moves.ready : []}
			picked={ashUi.picked ?? ashUi.spot ?? moves.openingCorner}
			cornerNote={(c) => (ash ? ashNote(ash, pub.buildings, name, c) : '')}
			hexLabel={picking?.hexLabel ??
				(isTide ? 'Move the robber or corsair to' : 'Move the robber to')}
			sideLabel={picking?.sideLabel ?? (isTide ? 'Route on' : 'Road on')}
			ghost={pending.last?.ghost ?? null}
			rolled={(phase === 'main' || phase === 'roll') && !tumbling ? lastRoll : null}
			oncorner={(c) => tutor.guard('corner', c, () => moves.oncorner(c))}
			onside={(x) => tutor.guard('side', x, () => moves.onside(x))}
			onhex={(h) => tutor.guard('hex', h, () => moves.onhex(h))}
			{name}
			sea={{ w: room.w, h: room.h, keep: [...hud, ...room.keep] }}
			over={pieces}
			{transformView}
			class="absolute inset-0 h-full w-full"
		/>
	{/if}
{/snippet}

{#snippet cities()}
	{#if ashCtx}<Tracks ui={ashUi} ctx={ashCtx} {name} list />{/if}
{/snippet}

{#snippet board()}
	<div class="eh-stage flex min-h-0 flex-1 flex-col">
		<Stage
			{news}
			over={overBoard}
			tray={choosing && caughtUp ? tray : undefined}
			dock={offers.dockOpen || offers.chip ? dock : undefined}
		>
			{#snippet children(room: StageRoom)}
				<SeaHud
					dice={{
						dice: pub?.dice ?? null,
						ash: isAsh,
						face: ash?.event ?? null,
						gate:
							gate && pub?.dice
								? {
										ring: `var(--ash-${gate.track})`,
										title: `Red ${pub.dice[1]}: ${TRACK_NAMES[gate.track]} level ${gate.level} or more draws a card`
									}
								: null,
						tumbling,
						rollKey: rollKeyOf(pub ?? null),
						caption: phase === 'opening' ? 'Opening' : `Turn ${pub?.turn ?? 0}`,
						label: rollLabel(pub ?? null)
					}}
					fleet={ash}
					width={room.w}
					under={wide}
					bind:roomy={seaRoomy}
					cities={seaRoomy && ashCtx ? cities : undefined}
					bind:keep={hud}
				/>
				<PanZoom {room} of="the island" still={wide} buttons={false} children={island} />
			{/snippet}
		</Stage>
	</div>
{/snippet}

{#snippet panel(id: string)}
	{#if id === 'players'}
		<PlayersPanel {watch} {seats} />
	{:else}
		<h3 class="text-sm font-semibold">What happened</h3>
		{#if log.length}
			<ol class="mt-2 space-y-0.5 text-sm">
				{#each log as e (e.key)}
					<li class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2">{e.text}</li>
				{/each}
			</ol>
		{:else}
			<p class="mt-1 text-sm text-ink-soft">Nothing yet.</p>
		{/if}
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
		{@const s = peek}
		{#snippet offerTo()}
			<button
				class="btn-accent h-11 w-full"
				onclick={() => {
					peek = null;
					trade.start(s);
				}}
			>
				<Icon name="swap" size={16} /> Offer {name(s)} a trade
			</button>
		{/snippet}
		<Sheet
			bind:open={() => peek !== null, (v) => (peek = v ? peek : null)}
			title={s === me ? 'You' : name(s)}
			size="l"
			glass
			footer={trade.canOffer(s) ? offerTo : undefined}
		>
			<PlayerSheet
				mat={mats[s]}
				name={name(s)}
				avatar={avatar(s)}
				bot={isBot(s)}
				online={s === me || isBot(s) || online(s)}
				you={s === me}
				turn={s === pub.current && phase !== 'over'}
				status={seatStatus(s)}
				last={lastDone.get(s) ?? null}
				pic={piecePicFor(root, pub, s)}
			/>
		</Sheet>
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
	/* the whole stage is sea: the board draws it, and this carries it round the rest */
	.eh-stage {
		--table: var(--eh-sea);
		background: var(--eh-sea-2);
		/* the sea is dark: the trade panel needs more of its paper to read, and still shows it */
		--dock-wash: color-mix(in srgb, var(--surface) 58%, transparent);
		color: var(--ink);
	}
	/* a phone's sheet: tall enough for the goods with your cards under them, and an offer's answers */
	.eh-frame {
		--frame-sheet: clamp(8rem, 20dvh, 11rem);
	}
	/* where the bank's cards come from and go: the foot of the sea */
	.bank {
		position: absolute;
		bottom: 0.5rem;
		left: 50%;
		width: 2rem;
		height: 1rem;
	}
</style>
