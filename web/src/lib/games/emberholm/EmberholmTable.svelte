<!--
	An Emberholm table for one seat: the island in a sea that fills the stage, the dice (and
	Ashfleet's fleet) afloat in its corners, and along the bottom the prompt bar. Your hand
	(resources, development cards) and what you can build are below that, or in a column on the
	left of a wide landscape window. The rail (a sheet on phones) holds the rest in one scroll: a
	row per player, trading (with players and the bank), the offers and what has happened.

	Hands are hidden: you see your own cards, everyone's card counts, and the cards that came face
	up from the bank.

	In the Ashfleet expansion (`pub.expansions`) the same table adds what the expansion brings, from
	`./ashfleet/`: the fleet's track and the event die up top, guards and palisades on the board,
	commodities in the hand, a City sheet (improvements and progress cards) and the answers the
	fleet and the cards ask for. Its board picks and choices live in `AshUi`, so this file only
	routes taps to it.
-->
<script lang="ts">
	import { fade } from 'svelte/transition';
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import { Trading, newDecliners, newTakers } from '#lib/games/trading.svelte.js';
	import { openTo, takeLapsed } from '#lib/engine/trade.js';
	import { MediaQuery } from 'svelte/reactivity';
	import Icon from '#lib/design/Icon.svelte';
	import Prompt, { type PromptStep } from '#lib/design/Prompt.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import ActionBar, { type ActionItem } from '#lib/design/ActionBar.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import { sideMat } from '#lib/design/table/placement.svelte.js';
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import { goalOf, handLimitOf, matFor } from './mat.js';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import {
		COSTS,
		DEV_NAMES,
		DEV_TEXT,
		EDITIONS,
		MAPS,
		GOOD_NAMES,
		GOODS,
		RESOURCE_NAMES,
		RESOURCES,
		TERRAIN_NAMES,
		HAND_LIMIT,
		ZERO,
		affords,
		countsText,
		mapOf,
		pickCards,
		total,
		type Action,
		type Counts,
		type Dev,
		type DevCard,
		type Event,
		type Offer,
		type PrivateView,
		type PublicView
	} from '#lib/engine/emberholm.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results, { type BreakdownRow } from '#lib/screens/Results.svelte';
	import PlayersPanel from '../PlayersPanel.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import {
		DEV_ICONS,
		GOOD_VARS,
		RESOURCE_ICONS,
		SHIP,
		CITY,
		TRACK_ICONS,
		SETTLEMENT
	} from './art.js';
	import Board from './Board.svelte';
	import type { Ghost } from './Board.types.js';
	import BuildArt from './BuildArt.svelte';
	import CostChips from './CostChips.svelte';
	import OfferCard from './OfferCard.svelte';
	import TradeForm from './TradeForm.svelte';
	import {
		ASK_WAITING,
		DEV_WHEN,
		aGood,
		askTurn,
		breakdownRows,
		eventText as eventTextOf,
		missingOf,
		plural,
		shortReason,
		type LogCtx
	} from './table.logic.js';
	import { actor, urgency } from './table.logic.js';
	import { Staged } from '../staged.svelte.js';
	import HowToPlay from './HowToPlay.svelte';
	import Reference from './Reference.svelte';
	import Resource from './Resource.svelte';
	import ResourcePicker from './ResourcePicker.svelte';
	import { cyclePick, pickList, stepPick } from './picks.js';
	import PartnerPicker from '#lib/design/PartnerPicker.svelte';
	import Takers from '#lib/design/Takers.svelte';
	import {
		PROGRESS_NAMES,
		PROGRESS_TEXT,
		RANK_NAMES,
		TRACK_NAMES,
		eventFace,
		gateLevel
	} from '#lib/engine/ashfleet.js';
	import { AshUi } from './ashfleet/controller.svelte.js';
	import AshChoice from './ashfleet/AshChoice.svelte';
	import AshHowToPlay from './ashfleet/HowToPlay.svelte';
	import City from './ashfleet/City.svelte';
	import CityCompact from './ashfleet/CityCompact.svelte';
	import YieldChips from './YieldChips.svelte';
	import SeaHud from './SeaHud.svelte';
	import RollOverlay from './RollOverlay.svelte';
	import type { KeepOut } from '../fit.js';
	import NewsSlot from '#lib/design/table/NewsSlot.svelte';
	import UnderBoard from '#lib/design/table/UnderBoard.svelte';
	import { News } from '../news.svelte.js';
	import { newsOf } from './news.js';
	import ReadCard from '../ReadCard.svelte';
	import { cardWhy } from './ashfleet/reasons.js';
	import { PROGRESS_TRACK } from './ashfleet/tracks.js';
	import Flights, { centre, type FlightView } from '#lib/design/table/Flights.svelte';
	import { landingFor, seatPoint } from '#lib/design/table/flights.js';
	import { pulseOf as pulse } from '#lib/design/table/pulse.js';
	import type { DeltaPart, DeltaPulse } from '#lib/design/table/Delta.svelte';
	import { Happenings, TIMING, type Flight, type Part } from './events.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { throttle } from '#lib/audio/cue.js';
	import { cue, useSounds } from '#lib/games/sounds.svelte.js';
	import { eventCues, PACK } from './sounds.js';
	import AshLayer, { ashNote } from './ashfleet/AshLayer.svelte';
	import LandingOverlay from './ashfleet/LandingOverlay.svelte';
	import Burning from './ashfleet/Burning.svelte';
	import { gameInfo } from '#lib/engine/index.js';
	import {
		GOAL_WORDS,
		RAID_COST,
		SHIP_COST,
		STAGE_COST,
		goalPoints
	} from '#lib/engine/tidewild.js';
	import type { TableUi } from './table-ui.js';
	import { TideUi } from './tidewild/controller.svelte.js';
	import SeaLayer from './tidewild/SeaLayer.svelte';
	import TideHowToPlay from './tidewild/HowToPlay.svelte';
	import TideWithAsh from './tidewild/WithAshfleet.svelte';
	import { tideText } from './tidewild/log.js';

	interface Props extends TableProps<Action> {
		/** Ashfleet: open with the City sheet up (the design prototype). */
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
	const { name, who, isBot, online, avatar, seatSkin } = watch;

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const priv = $derived(watch.priv);
	const legal = $derived(watch.legal);
	const me = $derived(watch.me);
	const seats = $derived([...Array(pub?.seats ?? rs.players.length).keys()]);
	const motion = $derived(watch.motion);
	const phase = $derived(pub?.phase ?? 'laying');
	const settled = $derived(snap?.activity === 'playing' && !rs.busy);
	const myTurn = $derived(!!pub && pub.current === me && phase !== 'over');
	const can = (type: Action['type']) => legal.some((a) => a.type === type);
	const have = $derived<Counts>(priv?.counts ?? ZERO);

	const send = watch.play;

	// ---- the Ashfleet expansion ---------------------------------------------------------------

	/** The table plays Ashfleet (expansions are fixed for the whole game). */
	const isAsh = $derived(!!pub?.expansions.includes('ashfleet'));
	const ash = $derived(pub?.ashfleet ?? null);
	/** The goods a hand shows: the resources, and in Ashfleet the commodities too. */
	const goods = $derived<readonly string[]>(isAsh ? GOODS : RESOURCES);
	const ashUi = new AshUi({
		pub: () => pub,
		priv: () => priv,
		legal: () => legal,
		me: () => me,
		send: (a) => void send(a)
	});
	/** Answers the fleet or a card asks of you that are made on the board. */
	const boardAsk = $derived(
		!!ashUi.ask && ['pillage', 'retreat', 'surrender', 'recruit'].includes(ashUi.ask.type)
	);
	let city = $state(untrack(() => openCity));
	/** A Shield's glyph (Icon's), for its flight and pulse. */
	const SHIELD = 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z';
	/** What just happened, shown where it happened for a moment (`events.svelte.ts`). */
	/** The updates you keep until you've read them (`prefs.keepNews`). */
	const news = new News();
	const happen = new Happenings(undefined, (cs) => sfx().playAll(throttle(cs)), {
		beat: (b) => {
			if (!prefs.keepNews) return;
			const item = newsOf(b, { me, who, look: partLook, text: eventText });
			if (item) news.add(item);
		},
		reset: () => news.clear()
	});
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});
	/** Sounds for what no beat shows (building, the robber, played cards, the end), and your turn. */
	useSounds({
		packs: [PACK],
		myTurn: () => myTurn,
		view: () => pub ?? null,
		map: (events) => eventCues(events, me, pub?.seats ?? 0)
	});
	$effect(() => {
		const p = pub;
		// your hand once every card in it is known: names a card stolen from or by you, for you
		const hand = priv && priv.hand.every((h) => h.resource !== null) ? priv.counts : null;
		untrack(() => happen.feed(p, me, hand));
	});
	$effect(() => () => happen.stop());
	/** How a part of a beat looks: a good's glyph in its colour, or a card. */
	function partLook(p: Part): Omit<DeltaPart, 'n' | 'label'> & { label: string } {
		const many = Math.abs(p.n) !== 1;
		if ('good' in p)
			return {
				color: `var(${GOOD_VARS[p.good]})`,
				icon: RESOURCE_ICONS[p.good],
				label: `${Math.abs(p.n)} ${GOODS[p.good]}`
			};
		if (p.card === 'shield')
			return {
				color: 'var(--accent)',
				icon: SHIELD,
				card: true,
				label: `${Math.abs(p.n)} Shield${many ? 's' : ''}`
			};
		if (p.card === 'dev' || p.card === 'hidden')
			return {
				color: 'var(--back-a)',
				card: true,
				label: `${Math.abs(p.n)} ${p.card === 'dev' ? 'development ' : ''}card${many ? 's' : ''}`
			};
		return {
			color: `var(--ash-${p.card})`,
			icon: TRACK_ICONS[p.card],
			card: true,
			label: `a ${TRACK_NAMES[p.card]} card`
		};
	}
	/** What each seat's hand just did, for its mat. */
	/** How your count of good `r` just changed, shown in its tile's pip. */
	function changeOf(r: number) {
		const m = happen.mine;
		return m?.counts[r] ? { n: m.counts[r], key: m.id, delay: m.delay, hold: m.hold } : null;
	}
	const pulseOf = (seat: number): DeltaPulse | null => pulse(happen.gains[seat], partLook);
	/** Where flights start and land: hexes on the board, mats, your resource tiles. */
	function boardPoint(hex: number | null): { x: number; y: number } | null {
		const svg = document.querySelector<SVGSVGElement>('[data-board] svg[role="group"]');
		if (!svg || !pub) return null;
		if (hex === null) return centre(svg);
		const h = (MAPS[mapOf(pub)] ?? MAPS.standard).hexes[hex];
		const m = svg.getScreenCTM();
		if (!h || !m) return null;
		const pt = new DOMPoint(h.x, h.y).matrixTransform(m);
		return { x: pt.x, y: pt.y };
	}
	const flights = $derived<FlightView[]>(
		happen.flights.map((f: Flight) => {
			const look = partLook(f.part);
			return {
				id: f.id,
				delay: f.delay,
				color: look.color,
				icon: look.icon,
				card: look.card,
				duration: TIMING.flight,
				from: () =>
					f.from === 'bank'
						? boardPoint(null)
						: 'hex' in f.from
							? boardPoint(f.from.hex)
							: seatPoint(f.from.seat),
				// yours land on what changed: the good's tile, the new development card, your city
				to: () =>
					f.to !== me
						? seatPoint(f.to)
						: 'good' in f.part
							? landingFor(f.to, `[data-good="${f.part.good}"]`)
							: f.part.card === 'dev'
								? landingFor(f.to, '[data-dev-hand] li:last-child')
								: f.part.card !== 'hidden'
									? landingFor(f.to, '.player-mat .wrap .city', '.player-mat-side .wrap .city')
									: seatPoint(f.to)
			};
		})
	);
	$effect(() => {
		// A pick or choice for a turn or question that's over is dropped.
		void phase;
		if (!myTurn && !ashUi.ask) untrack(() => ashUi.clear());
	});

	// ---- the Tidewild expansion -----------------------------------------------------------------

	const isTide = $derived(!!pub?.expansions.includes('tidewild'));
	const tide = $derived(pub?.tidewild ?? null);
	const tideUi = new TideUi({
		pub: () => pub,
		priv: () => priv,
		legal: () => legal,
		me: () => me,
		propose: (a, label, ghost) => propose(a, label, ghost)
	});
	/** Each expansion's controller; the one with a pick in progress gets the board's taps. */
	const uis: TableUi[] = [ashUi, tideUi];
	const picking = $derived(uis.find((u) => u.target) ?? null);
	/** Clears every controller's pick but `keep`'s (one pick at a time). */
	function only(keep: TableUi | null) {
		for (const u of uis) if (u !== keep) u.clear();
	}
	/** A coast side can take a road or a ship: which one a tap places (opening, free routes). */
	let seaRoute = $state(false);
	$effect(() => {
		// Each placement starts with roads.
		void phase;
		void pub?.openingStep;
		seaRoute = false;
	});
	/** The names of the expansions on, for the header. */
	const expansionNames = $derived(
		(pub?.expansions ?? []).map(
			(id) => gameInfo('emberholm')?.expansions?.find((x) => x.id === id)?.name ?? id
		)
	);
	const winPoints = $derived(pub ? goalOf(pub) : 0);
	$effect(() => {
		// A pick for a turn that's over is dropped.
		void phase;
		if (!myTurn) untrack(() => tideUi.clear());
	});

	// ---- the opening ----------------------------------------------------------------------------

	let openingCorner = $state<number | null>(null);
	const settleMoves = $derived(
		legal.filter((a): a is Extract<Action, { type: 'settle' }> => a.type === 'settle')
	);
	/** T2.2: opening placements with a ship. */
	const openingShips = $derived(tideUi.openingCorners);
	const opening = $derived(settleMoves.length > 0 || openingShips.length > 0);
	$effect(() => {
		if (!opening) openingCorner = null;
	});
	/** The routes an opening settlement on `c` may take: roads, then ships. */
	const openingRoutes = (c: number) => ({
		roads: settleMoves.filter((a) => a.corner === c).map((a) => a.side),
		ships: tideUi.openingShips(c)
	});

	// ---- staged moves: a tap shows the piece, a second tap or the button sends it ----------------

	type Pending = { action: Action; label: string; ghost: Ghost };
	const pending = new Staged<Pending>(1);
	const sameSpot = (a: Ghost, b: Ghost) =>
		a.side === b.side && a.corner === b.corner && a.hex === b.hex && a.city === b.city;
	function propose(action: Action, label: string, spot: Omit<Ghost, 'seat'>) {
		const ghost = { ...spot, seat: me };
		const cur = pending.last;
		if (
			prefs.confirmMoves &&
			!(cur && cur.action.type === action.type && sameSpot(cur.ghost, ghost))
		)
			return (cue('ui.tap'), pending.add({ action, label, ghost }));
		commit(action);
	}
	function commit(action: Action) {
		pending.clear();
		mode = null;
		openingCorner = null;
		void send(action);
	}
	function confirmPending() {
		const p = pending.last;
		if (p) commit(p.action);
	}
	function cancelPending() {
		if (pending.size) cue('ui.cancel');
		pending.clear();
		openingCorner = null;
	}
	$effect(() => {
		// A move staged for a turn that's over (or a phase that moved on) is dropped.
		if (!myTurn) untrack(() => pending.clear());
	});
	let lastPhase = '';
	$effect(() => {
		if (phase !== lastPhase) untrack(() => pending.clear());
		lastPhase = phase;
	});

	// ---- building -------------------------------------------------------------------------------

	type Mode = 'road' | 'settlement' | 'city';
	let mode = $state<Mode | null>(null);
	const main = $derived(phase === 'main' && myTurn);
	$effect(() => {
		if (!main) mode = null;
	});
	$effect(() => {
		// One thing at a time: a build or an expansion's pick.
		if (mode) untrack(() => only(null));
	});
	$effect(() => {
		if (picking) untrack(() => (mode = null));
	});
	function cost(m: Mode): Counts {
		return COSTS[m];
	}
	function targetsFor(m: Mode): number[] {
		if (!priv) return [];
		return m === 'road'
			? priv.roadSides
			: m === 'settlement'
				? priv.settlementCorners
				: priv.cityCorners;
	}
	function build(m: Mode, at: number) {
		if (!priv) return;
		const pay = pickCards(priv.hand, cost(m));
		if (!pay) return void (mode = null);
		if (m === 'road') propose({ type: 'road', side: at, pay }, 'Build road', { side: at });
		else propose({ type: m, corner: at, pay }, `Build ${m}`, { corner: at, city: m === 'city' });
	}
	function buy() {
		const pay = priv && pickCards(priv.hand, COSTS.card);
		if (pay) void send({ type: 'buy', pay });
	}

	// ---- 7s: discards and the robber ---------------------------------------------------------------

	const owe = $derived(pub?.players[me]?.discard ?? 0);
	let discarding = $state<Counts>([0, 0, 0, 0, 0, 0, 0, 0]);
	$effect(() => {
		if (!owe) discarding = [0, 0, 0, 0, 0, 0, 0, 0];
	});
	/** A 7 asks you to discard (picked by tapping your hand). */
	/** A tap on a tile of your hand on a 7: one more to give up, back to none after all of it. */
	function toggleDiscard(r: number) {
		discarding = cyclePick(discarding, r, have, owe);
	}
	function discard() {
		const cards = priv && pickCards(priv.hand, discarding);
		if (cards && cards.length === owe) void send({ type: 'discard', cards });
	}

	let robberHex = $state<number | null>(null);
	const robberMoves = $derived(
		legal.filter((a): a is Extract<Action, { type: 'robber' }> => a.type === 'robber')
	);
	$effect(() => {
		if (!robberMoves.length) robberHex = null;
	});
	/** T5.1: on a sea hex the corsair moves instead of the robber. */
	const atSea = (h: number) => pub?.terrain[h] === 'sea';
	const thiefHexes = $derived([...new Set(robberMoves.map((a) => a.hex)), ...tideUi.corsairHexes]);
	const victimsAt = (h: number) =>
		atSea(h)
			? tideUi.corsairVictims(h)
			: robberMoves.filter((a) => a.hex === h && a.victim !== null).map((a) => a.victim as number);
	function thief(hex: number, victim: number | null): Action {
		return atSea(hex)
			? { type: 'tide', act: { type: 'corsair', hex, victim } }
			: { type: 'robber', hex, victim };
	}
	function onhex(h: number) {
		if (picking) return picking.onhex(h);
		const vs = victimsAt(h);
		if (vs.length <= 1)
			propose(
				thief(h, vs[0] ?? null),
				atSea(h) ? 'Move corsair here' : 'Move robber here',
				atSea(h) ? { hex: h, piece: 'corsair' } : { hex: h }
			);
		else {
			pending.clear();
			robberHex = h;
		}
	}

	// ---- development cards --------------------------------------------------------------------------

	let choosing = $state<{ card: number; dev: 'harvest' | 'corner'; picks: Counts } | null>(null);
	const playable = (d: DevCard) =>
		d.dev !== null &&
		d.dev !== 'relic' &&
		legal.some((a) => a.type === 'play' && a.card === d.card);
	function play(d: DevCard) {
		if (!playable(d) || !d.dev) return;
		if (d.dev === 'harvest' || d.dev === 'corner')
			choosing = { card: d.card, dev: d.dev, picks: [...ZERO] };
		else void send({ type: 'play', card: d.card, dev: d.dev, resources: [] });
	}
	/** Plays the card with this id as your hand has it now (the reader may be closing). */
	function playById(card: number) {
		const d = priv?.devs.find((x) => x.card === card);
		if (d) play(d);
	}
	/** A development card opened to read (`CardDetail`), by card. */
	let viewingDev = $state<number | null>(null);
	const openDev = $derived(priv?.devs.find((d) => d.card === viewingDev) ?? null);
	/** Why a development card can't be played now (R8.2). */
	function devWhy(d: DevCard): string | null {
		if (playable(d)) return null;
		if (!myTurn) return 'Only on your turn.';
		if (d.fresh) return 'Not the turn you bought it.';
		if (pub?.devPlayed) return 'You have already played a card this turn.';
		return 'Not right now: finish what the turn asks first.';
	}
	/** Harvest takes two from the bank, corner names one: picked, then confirmed. */
	const choosingNeed = $derived(choosing?.dev === 'harvest' ? 2 : 1);
	function confirmChoosing() {
		if (!choosing || total(choosing.picks) !== choosingNeed) return;
		const { card, dev, picks } = choosing;
		choosing = null;
		void send({ type: 'play', card, dev, resources: pickList(picks) });
	}
	const relics = $derived((priv?.devs ?? []).filter((d) => d.dev === 'relic').map((d) => d.card));
	const canClaim = $derived(can('claim'));
	function claim() {
		void send({ type: 'claim', relics });
	}

	// ---- trading --------------------------------------------------------------------------------

	const wide = new MediaQuery('(min-width: 1024px)');
	/** Your mat in a column left of the board (wide landscape windows), else below it. */
	const sideMode = $derived(sideMat.current);
	/** Most of one good anyone can ask for: all the cards of it (R1.6). */
	const perGood = $derived(pub ? EDITIONS[pub.island].perResource : 0);
	let trading = $state(false);
	let partner = $state<number | null>(null);
	let give = $state<Counts>([...ZERO]);
	let want = $state<Counts>([...ZERO]);
	let bankGive = $state<number | null>(null);
	let bankTake = $state<number | null>(null);
	/** R3.3: a second turn (large island): no roll, no trading with players either way. */
	const second = $derived(pub?.lead != null);
	const canTrade = $derived(
		phase === 'main' && !!pub && (myTurn || (pub.current !== me && !second))
	);
	const partners = $derived(
		pub && !second ? (myTurn ? seats.filter((s) => s !== me) : [pub.current]) : []
	);
	$effect(() => {
		if (!canTrade) trading = false;
	});
	$effect(() => {
		const list = partners;
		untrack(() => {
			if (partner !== null && !list.includes(partner)) partner = null;
			if (partner === null && list.length === 1) partner = list[0];
		});
	});
	function startTrade(to: number | null = null, w: Counts = [...ZERO], g: Counts = [...ZERO]) {
		partner = to ?? (partners.length === 1 ? partners[0] : null);
		give = g;
		want = w;
		bankGive = null;
		bankTake = null;
		trading = true;
	}
	/** A side of the offer changed in its picker. R5.2: never the same resource on both sides. */
	function setSide(which: 'give' | 'want', next: Counts) {
		const other = [...(which === 'give' ? want : give)] as Counts;
		next.forEach((n, r) => n > 0 && (other[r] = 0));
		if (which === 'give') [give, want] = [next, other];
		else [want, give] = [next, other];
	}
	const wantMax = $derived(goods.map(() => perGood));
	/** On your turn, `partner` null is anyone (R5.1). */
	const offerReady = $derived((partner !== null || myTurn) && total(give) > 0 && total(want) > 0);
	function sendOffer() {
		if (!priv || (partner === null && !myTurn)) return;
		const cards = pickCards(priv.hand, give);
		if (!cards) return;
		void send({ type: 'offer', to: partner, give: cards, want: [...want] as Counts });
		give = [...ZERO];
		want = [...ZERO];
		if (!wide.current) trading = false;
	}
	const ratios = $derived<Counts>(pub?.players[me]?.ratios ?? [4, 4, 4, 4, 4, 4, 4, 4]);
	const bankReady = $derived(
		bankGive !== null &&
			bankTake !== null &&
			bankGive !== bankTake &&
			have[bankGive] >= ratios[bankGive] &&
			(pub?.bank[bankTake] ?? 0) > 0
	);
	function sendBank() {
		if (!priv || bankGive === null || bankTake === null) return;
		const w: Counts = [...ZERO];
		w[bankGive] = ratios[bankGive];
		const cards = pickCards(priv.hand, w);
		if (cards) void send({ type: 'bank', good: bankGive, give: cards, take: bankTake });
		bankGive = null;
		bankTake = null;
	}
	const book = new Trading<Offer>(() => ({ offers: pub?.offers ?? [], me }), name);
	function accept(o: Offer) {
		const cards = priv && pickCards(priv.hand, o.want);
		if (cards) void send({ type: 'accept', id: o.id, give: cards });
	}
	function counter(o: Offer) {
		void send({ type: 'decline', id: o.id });
		startTrade(o.from, o.gives, o.want.map((n, r) => Math.min(n, have[r])) as Counts);
	}

	/**
	 * Offers of yours that vanished: accepted, or turned down (not those whose cards you spent or
	 * you withdrew); and someone new who'd take one of yours.
	 */
	let lastOffers: Offer[] | null = null;
	$effect(() => {
		const offers = pub?.offers;
		const recent = (pub?.events ?? []).slice(-6);
		const hand = new Set((priv?.hand ?? []).map((h) => h.card));
		untrack(() => {
			if (!offers) return;
			if (lastOffers && phase === 'main') {
				for (const s of newTakers(lastOffers, offers, me))
					toast(`${name(s)} would take your offer`, 'good');
				for (const s of newDecliners(lastOffers, offers, me))
					toast(`${name(s)} declined your offer`, 'warn', 4000);
				for (const o of lastOffers) {
					if (o.from !== me || offers.some((x) => x.id === o.id)) continue;
					if (takeLapsed(o.id)) {
						toast('Your offer expired: nobody answered in time', 'info', 4000);
						continue;
					}
					const traded = recent.findLast(
						(e) => e.type === 'traded' && e.from === me && (o.to === null || e.to === o.to)
					);
					if (traded?.type === 'traded' && o.to === null) {
						// You chose them: no news.
					} else if (traded?.type === 'traded')
						toast(`${name(traded.to)} accepted your offer`, 'good');
					else if (o.to !== null && o.give.every((c) => hand.has(c)))
						toast(`${name(o.to)} turned down your offer`, 'warn', 4000);
				}
			}
			lastOffers = offers;
		});
	});

	// ---- the board's targets ---------------------------------------------------------------------

	const boardCorners = $derived.by(() => {
		if (rs.busy) return [];
		if (boardAsk) return ashUi.corners;
		if (picking) return picking.corners;
		if (opening)
			return openingCorner === null
				? [...new Set([...settleMoves.map((a) => a.corner), ...openingShips])]
				: [];
		if (main && (mode === 'settlement' || mode === 'city')) return targetsFor(mode);
		return [];
	});
	const boardSides = $derived.by(() => {
		if (rs.busy) return [];
		if (picking) return picking.sides;
		if (opening && openingCorner !== null) {
			const r = openingRoutes(openingCorner);
			return [...new Set([...r.roads, ...r.ships])];
		}
		if (phase === 'roads' && myTurn)
			return [...new Set([...(priv?.roadSides ?? []), ...tideUi.freeShips])];
		if (main && mode === 'road') return targetsFor('road');
		return [];
	});
	const boardHexes = $derived(
		rs.busy
			? []
			: picking
				? picking.hexes
				: thiefHexes.length && robberHex === null
					? thiefHexes
					: []
	);
	/** Whether a tap on `s` places a ship, given the routes it could take. */
	const byShip = (s: number, roads: number[], ships: number[]) =>
		ships.includes(s) && (!roads.includes(s) || seaRoute);
	function settleOn(corner: number, side: number) {
		const r = openingRoutes(corner);
		if (byShip(side, r.roads, r.ships))
			propose({ type: 'tide', act: { type: 'settle', corner, side } }, 'Settle here', {
				corner,
				side,
				piece: 'ship'
			});
		else propose({ type: 'settle', corner, side }, 'Settle here', { corner, side });
	}
	function oncorner(c: number) {
		if (boardAsk) return ashUi.oncorner(c);
		if (picking) return picking.oncorner(c);
		if (opening) {
			openingCorner = c;
			pending.clear();
			const r = openingRoutes(c);
			const sides = [...new Set([...r.roads, ...r.ships])];
			if (sides.length === 1) settleOn(c, sides[0]);
		} else if (mode === 'settlement' || mode === 'city') build(mode, c);
	}
	function onside(s: number) {
		if (picking) return picking.onside(s);
		if (opening && openingCorner !== null) settleOn(openingCorner, s);
		else if (phase === 'roads') {
			if (byShip(s, priv?.roadSides ?? [], tideUi.freeShips))
				propose({ type: 'tide', act: { type: 'ship', side: s, pay: [] } }, 'Place ship', {
					side: s,
					piece: 'ship'
				});
			else propose({ type: 'road', side: s, pay: [] }, 'Lay road', { side: s });
		} else if (mode === 'road') build('road', s);
	}
	/** A coast side offers both a road and a ship: the prompt offers the other one. */
	const routeChoice = $derived.by(() => {
		if (!myTurn) return false;
		if (opening && openingCorner !== null) {
			const r = openingRoutes(openingCorner);
			return r.roads.some((x) => r.ships.includes(x));
		}
		return phase === 'roads' && (priv?.roadSides ?? []).some((x) => tideUi.freeShips.includes(x));
	});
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
	/** The last thing each seat did ("built a settlement"), from the recent events. */
	const lastDone = $derived.by(() => {
		const out = new Map<number, string>();
		const ev = pub?.events ?? [];
		for (let i = ev.length - 1; i >= Math.max(0, ev.length - 40); i--) {
			const s = actor(ev[i]);
			if (s === null || out.has(s)) continue;
			const t = eventText(ev[i]);
			if (!t) continue;
			const lead = `${who(s)} `;
			out.set(s, (t.startsWith(lead) ? t.slice(lead.length) : t).replace(/\.$/, ''));
		}
		return out;
	});
	/** Offers that belong on a player's side of the table: theirs, and yours to them. */
	const offersOf = (s: number) =>
		book.ordered.filter((o) => o.from === s || (o.from === me && o.to === s));
	/** Your offers to anyone: they belong to nobody else's side. */
	const openOffers = $derived(book.ordered.filter((o) => o.from === me && o.to === null));
	const canOffer = (s: number) =>
		phase === 'main' && !second && s !== me && (myTurn || s === pub?.current) && !rs.busy;

	// ---- what just happened: others' new pieces glow for a moment ------------------------------

	let fresh = $state<{ corners: number[]; sides: number[] }>({ corners: [], sides: [] });
	let seen: { b: PublicView['buildings']; t: PublicView['roads'] } | null = null;
	let freshTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const b = pub?.buildings;
		const t = pub?.roads;
		untrack(() => {
			if (!b || !t) return;
			if (seen && seen.b.length === b.length) {
				const was = seen;
				const corners = b.flatMap((x, i) =>
					x && x.owner !== me && (!was.b[i] || was.b[i]?.city !== x.city) ? [i] : []
				);
				const sides = t.flatMap((x, i) => (x !== null && x !== me && was.t[i] === null ? [i] : []));
				if (corners.length || sides.length) {
					fresh = { corners, sides };
					clearTimeout(freshTimer);
					freshTimer = setTimeout(() => (fresh = { corners: [], sides: [] }), 3200);
				}
			}
			seen = { b, t };
		});
	});

	// ---- how to do it: the hint under the prompt, and the turn's steps --------------------------

	const hint = $derived.by((): string => {
		if (!pub || rs.busy) return '';
		if (pending.last && myTurn)
			return `Or press ${pending.last.label}. Cancel to pick another spot.`;
		if (picking?.prompt && myTurn) return 'Tap a glowing spot on the island.';
		switch (phase) {
			case 'opening':
				if (!opening)
					return 'Each player places a settlement and a road, then a second pair in reverse order.';
				return openingCorner === null
					? 'Tap a glowing corner. Settlements need at least two sides between them.'
					: `Tap a glowing side next to your settlement.${routeChoice ? ' Switch to a ship with the button.' : ''}`;
			case 'roll':
				if (myTurn)
					return canClaim
						? 'Your relics make enough points: show them to win now.'
						: 'Every hex showing the number pays the settlements and cities around it.';
				return 'When they roll, every hex with that number pays its neighbours, you included.';
			case 'discard':
				return owe
					? `Over ${handLimitOf(pub, me)} cards: tap ${owe} of your resources to give them up.`
					: 'Players holding too many cards give up half.';
			case 'robber':
				if (!myTurn) return 'The robber stops a hex producing and its mover takes a card.';
				return robberHex !== null
					? 'Pick whose hand to draw a card from.'
					: 'Tap a glowing hex: it stops producing, and you take a card from a player beside it.';
			case 'roads':
				return myTurn ? 'Tap glowing sides to place them free.' : '';
			case 'main':
				if (myTurn) {
					if (mode)
						return `Tap a glowing ${mode === 'road' ? 'side' : 'corner'}, or tap ${mode === 'road' ? 'Road' : mode === 'settlement' ? 'Settlement' : 'City'} again to stop.`;
					if (second)
						return isAsh
							? 'No roll and no trades with players: build, improve, use guards, trade with the bank.'
							: 'No roll and no trades with players: build, or trade with the bank.';
					return 'Build, trade or play a card, then end your turn.';
				}
				if (book.toMe.length)
					return wide.current
						? 'Answer it on their side of the table, beside the board.'
						: 'Answer it below: accept, counter or decline.';
				if (second) return 'A second turn: only bank trades.';
				return `You can offer ${name(pub.current)} a trade while it is their turn.`;
			case 'pick':
				return veinOwed ? 'Each ember vein next to you pays a resource you choose.' : '';
		}
		return '';
	});
	const steps = $derived.by((): PromptStep[] => {
		if (!myTurn || !pub) return [];
		if (phase === 'opening') {
			const v = openingCorner === null;
			return [
				{ label: 'Settlement', now: v, done: !v },
				{ label: isTide ? 'Road or ship' : 'Road', now: !v }
			];
		}
		if (second)
			return phase === 'main' ? [{ label: 'Build', now: true }, { label: 'End turn' }] : [];
		// A 7's discards and the robber belong to the roll; roads, answers and picks to the turn.
		const rolling = ['roll', 'discard', 'robber'].includes(phase);
		if (!rolling && !['main', 'roads', 'answer', 'pick'].includes(phase)) return [];
		return [
			{ label: 'Roll', now: rolling, done: !rolling },
			{ label: isAsh ? 'Build, trade, improve' : 'Trade and build', now: !rolling },
			{ label: 'End turn' }
		];
	});

	// ---- what you can do: every action, with why not ---------------------------------------------

	const startMode = (m: Mode) => {
		pending.clear();
		mode = mode === m ? null : m;
	};
	const whyTrade = $derived.by((): string | null => {
		if (canTrade && !rs.busy) return null;
		if (rs.busy) return 'Sending';
		if (second) return myTurn ? 'Only bank trades on a second turn' : 'No trades on a second turn';
		if (phase === 'roll' || phase === 'opening') return 'Trade after the roll';
		return 'Finish this step first';
	});
	const actionItems = $derived.by((): ActionItem[] => {
		if (!pub || !priv) return [];
		const items: ActionItem[] = BUILDS.filter((b) => !isAsh || b.m !== 'card').map((b) => {
			const ok = buildable(b.m);
			return {
				id: b.m,
				label: b.m === 'card' ? 'Dev card' : b.label,
				cost: COSTS[b.m],
				why: ok ? null : whyNot(b.m),
				short: ok ? undefined : shortWhy(COSTS[b.m], whyNot(b.m)),
				on: b.m === 'card' ? undefined : mode === b.m,
				onclick: () => (b.m === 'card' ? buy() : startMode(b.m as Mode))
			};
		});
		// wide screens have the guards on your mat's city aside
		if (isAsh && !wide.current) {
			items.push({
				id: 'guard',
				label: 'Guards',
				icon: 'shield',
				note: guardsReady ? 'raise, act' : 'see yours',
				why: null,
				opens: true,
				on: ashUi.target?.kind === 'raise',
				onclick: showGuards
			});
		}
		if (isTide) {
			items.push({
				id: 'ship',
				label: 'Ship',
				cost: SHIP_COST,
				why: tideUi.canShip && !rs.busy ? null : main ? whyNotShip() : 'Not your turn',
				short: main && !rs.busy ? shortWhy(SHIP_COST, whyNotShip()) : undefined,
				on: tideUi.target?.kind === 'ship',
				onclick: () => (pending.clear(), (mode = null), only(tideUi), tideUi.ship())
			});
			items.push({
				id: 'sail',
				label: 'Sail',
				note: '1 a turn',
				why:
					main && !rs.busy && tideUi.movable.length
						? null
						: main
							? 'No ship can move now'
							: 'Not your turn',
				on: tideUi.target?.kind === 'move',
				onclick: () => (pending.clear(), (mode = null), only(tideUi), tideUi.move())
			});
			const goal = tide?.goal;
			if (goal?.goal === 'works')
				items.push({
					id: 'stage',
					label: 'Stage',
					cost: STAGE_COST,
					why:
						main && !rs.busy && tideUi.canWork
							? null
							: whyNotGoal(STAGE_COST, 'Build beside the works'),
					onclick: () => (pending.clear(), (mode = null), only(null), tideUi.work())
				});
			else if (goal?.goal === 'keeps')
				items.push({
					id: 'raid',
					label: 'Raid',
					cost: RAID_COST,
					why:
						main && !rs.busy && tideUi.raidHexes.length
							? null
							: whyNotGoal(RAID_COST, goal.raided ? 'One raid a turn' : 'Sail beside a keep'),
					on: tideUi.target?.kind === 'raid',
					onclick: () => (pending.clear(), (mode = null), only(tideUi), tideUi.raid())
				});
		}
		const offerTo = canTrade && !myTurn ? pub.current : null;
		items.push({
			id: 'trade',
			label: offerTo !== null ? 'Offer' : 'Trade',
			icon: 'swap',
			note: offerTo !== null ? `to ${name(offerTo)}` : undefined,
			why: whyTrade,
			aside: true,
			on: trading,
			opens: !wide.current,
			onclick: () => (trading && wide.current ? (trading = false) : startTrade(offerTo))
		});
		// What doesn't fit goes behind "More" from the end: the rarest moves last.
		const ORDER = ['road', 'settlement', 'city', 'ship', 'sail', 'trade', 'guard', 'card'];
		const rank = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);
		return items.sort((x, y) => rank(x.id) - rank(y.id));
	});

	// ---- what now -------------------------------------------------------------------------------

	const waitNames = $derived(watch.waiting.map(name));
	/** A7: what the table waits on in Ashfleet, for you or for others. */
	function ashStatus(others: string): Status {
		const a = ashUi.ask;
		if (a) return askTurn(a, name);
		const what = ash?.ask?.type;
		return wait(`Waiting for ${others} ${ASK_WAITING[what ?? ''] ?? ''}`.trim());
	}
	const status = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			shuffling: phase === 'laying' ? 'Shuffling the development cards' : 'Shuffling a hand',
			revealing: phase === 'laying' ? 'Dealing' : 'Showing cards',
			drawing: phase === 'laying' ? 'Laying out the island' : 'Rolling'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		const others = list(waitNames);
		const cur = name(pub.current);
		if (pending.last && myTurn) return turn('Tap it again to confirm');
		if (picking?.prompt && myTurn) return turn(picking.prompt);
		switch (phase) {
			case 'opening':
				if (opening)
					return turn(
						openingCorner === null
							? `Place your ${(pub.openingStep ?? 0) < pub.seats ? 'first' : 'second'} settlement`
							: isTide
								? `Now its ${seaRoute ? 'ship' : 'road'}: pick a side`
								: 'Now its road: pick a side'
					);
				return wait(`${cur} is placing a settlement`);
			case 'roll':
				if (myTurn) return turn(canClaim ? 'You can win: show your relics' : 'Your turn: roll');
				if (isAsh && ash && ash.fleet + 1 >= ash.fleetSteps)
					return wait(`${cur}'s turn: one more ship and the fleet lands`);
				return wait(`${cur}'s turn`);
			case 'discard':
				if (owe) return turn(`A 7: discard ${owe} (${total(discarding)} picked)`);
				return wait(`Waiting for ${others} to discard`);
			case 'robber':
				if (myTurn)
					return turn(
						robberHex !== null
							? 'Whom do you take a card from?'
							: isTide
								? 'Move the robber, or the corsair at sea'
								: 'Move the robber'
					);
				return wait(`${cur} is moving the ${isTide ? 'robber or the corsair' : 'robber'}`);
			case 'roads':
				if (myTurn)
					return turn(
						isTide
							? `Place ${pub.freeRoads} free ${pub.freeRoads === 1 ? 'road or ship' : 'roads or ships'}`
							: `Place ${pub.freeRoads} free ${pub.freeRoads === 1 ? 'road' : 'roads'}`
					);
				return wait(`${cur} is laying roads`);
			case 'main':
				if (myTurn) {
					if (canClaim) return turn('You can win: show your relics');
					if (mode) return turn(`Place a ${mode}`);
					if (book.pickLine) return turn(book.pickLine);
					if (isAsh && (priv?.ashfleet?.held.length ?? 0) > 4)
						return turn('Play or put back progress cards down to 4');
					return turn(second ? 'Your second turn' : 'Your turn');
				}
				if (second) return wait(`${cur} takes a second turn`);
				if (book.toMe.some((o) => o.to === me)) return turn(`${cur} made you an offer`);
				if (book.toMe.length) return turn(`${cur} asks who wants a trade`);
				return wait(`${cur} is trading and building`);
			case 'answer':
				return ashStatus(others);
			case 'pick':
				if (veinOwed) return turn(`Ember vein: take ${veinOwed} of your choice`);
				return wait(`Waiting for ${others} to choose from an ember vein`);
			case 'over':
				return wait('Game over');
		}
		return work('…');
	});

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
	const log = $derived(
		(pub?.events ?? [])
			.map((e, i) => ({ key: i, text: eventText(e) }))
			.filter((x) => x.text)
			.reverse()
			.slice(0, 40)
	);

	// ---- the end -------------------------------------------------------------------------------

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'tampered with the cards'));
	const breakdown = $derived(pub?.finalPoints ? breakdownRows(pub, seats) : []);

	/** The board's measured box, and what floats in its sea. */
	let seaW = $state(0);
	let seaH = $state(0);
	let hud = $state<KeepOut[]>([]);
	let newsW = $state(0);
	let newsH = $state(0);
	/** The updates' slot along the bottom of the sea, kept clear while you keep updates. */
	const keepOut = $derived<KeepOut[]>(
		prefs.keepNews && newsH
			? [...hud, { x: (seaW - newsW) / 2, y: seaH - newsH - 8, w: newsW, h: newsH }]
			: hud
	);

	const dice = $derived(pub?.dice ?? null);
	/** Which roll the dice show (a second turn shows its lead's roll), so a new one can shake. */
	const rollKey = $derived(dice && pub ? (pub.lead != null ? pub.turn - 1 : pub.turn) : null);
	/** The dice are tumbling over the board: the ones beside it wait for them to land. */
	const tumbling = $derived(!!happen.rolling && !happen.rolling.landed);
	/** A2.2: the gate the event die opened, and the level that draws from it at this red die. */
	const gate = $derived.by(() => {
		if (!dice || ash?.event == null) return null;
		const f = eventFace(ash.event);
		return f.ship ? null : { track: f.track, level: gateLevel(dice[1]) };
	});
	const rollLabel = $derived.by(() => {
		if (!dice) return '';
		if (!isAsh) return `Rolled ${dice[0]} and ${dice[1]}`;
		const ev =
			ash?.event == null
				? ''
				: gate
					? `, and the ${TRACK_NAMES[gate.track]} gate: level ${gate.level} or more draws`
					: ', and a ship';
		return `Rolled yellow ${dice[0]} and red ${dice[1]}${ev}`;
	});
	const BUILDS: { m: Mode | 'card'; label: string }[] = [
		{ m: 'road', label: 'Road' },
		{ m: 'settlement', label: 'Settlement' },
		{ m: 'city', label: 'City' },
		{ m: 'card', label: 'Card' }
	];
	/** Ashfleet: a chooser over the hand (a choice in progress, or an answer made off the board). */
	const ashChooser = $derived(
		!!ashUi.choice || (!!ashUi.ask && (!boardAsk || ashUi.ask.type === 'recruit'))
	);
	/** Points you to your guards: on your mat (scrolled to, briefly lit), or in the City sheet. */
	function showGuards() {
		if (!wide.current) return void (city = true);
		const el = document.querySelector<HTMLElement>('[data-guards]');
		el?.scrollIntoView({ block: 'nearest', behavior: motion ? 'smooth' : 'auto' });
		el?.querySelector<HTMLElement>('button:not(.tip)')?.focus({ preventScroll: true });
	}
	const guardsReady = $derived(
		main &&
			!rs.busy &&
			ashUi.moves.some((a) => ['raise', 'promote', 'activate', 'move', 'chase'].includes(a.type))
	);
	/** T4.2: resources you're still to take from an ember vein, and what you've picked. */
	const veinOwed = $derived(tide?.pick?.[me] ?? 0);
	let veinPicks = $state<Counts>([...ZERO]);
	$effect(() => {
		if (!veinOwed) veinPicks = [...ZERO];
	});
	function whyNotShip(): string {
		if (rs.busy) return 'Sending';
		const missing = missingOf(SHIP_COST, have);
		if (total(missing)) return `Need ${countsText(missing)}`;
		return 'Nowhere to sail one';
	}
	/** Why a goal's paid move is off: the cost first, else where to stand. */
	function whyNotGoal(cost: Counts, where: string): string {
		if (!main) return 'Not your turn';
		const missing = missingOf(cost, have);
		return total(missing) ? `Need ${countsText(missing)}` : where;
	}
	function buildable(m: Mode | 'card'): boolean {
		if (!main || rs.busy) return false;
		if (m === 'card') return can('buy');
		return affords(have, COSTS[m]) && targetsFor(m).length > 0;
	}
	/**
	 * The few words a blocked tile shows under its cost: what's missing, or that there's no spot.
	 * Nothing for "not now" reasons (the prompt says whose turn and what step it is).
	 */
	function shortWhy(cost: Counts, why: string): string | undefined {
		if (!main || rs.busy) return undefined;
		return shortReason(cost, why, have);
	}
	/** Why a build button is off: it stays on the table all game, so it says. */
	function whyNot(m: Mode | 'card'): string {
		if (!myTurn) return 'Not your turn';
		if (phase === 'opening') return 'Once everyone has settled';
		if (phase === 'roll') return 'Roll first';
		if (phase !== 'main') return 'Finish this step first';
		if (rs.busy) return 'Sending';
		const missing = missingOf(COSTS[m], have);
		if (total(missing)) return `Need ${countsText(missing)}`;
		return m === 'card' ? 'No cards left' : 'Nowhere to build one';
	}
</script>

{#snippet costChips(cost: unknown, dense: boolean)}
	<CostChips cost={cost as Counts} {dense} {have} />
{/snippet}

{#snippet buildArt(a: ActionItem)}
	<BuildArt id={a.id} seat={me} />
{/snippet}

{#snippet offerCard(o: Offer, compact = false)}
	<OfferCard
		{o}
		{me}
		{have}
		busy={rs.busy}
		{compact}
		{who}
		send={(a) => send(a)}
		onaccept={accept}
		oncounter={counter}
		players={pub?.players.length ?? 0}
	/>
{/snippet}

{#snippet tradeForm()}
	<TradeForm
		{second}
		{myTurn}
		busy={rs.busy}
		current={pub?.current ?? 0}
		{name}
		detail={(s) => `${pub?.players[s].cards ?? 0} cards`}
		{partners}
		bind:partner
		{goods}
		{have}
		{give}
		{want}
		{wantMax}
		{offerReady}
		{ratios}
		bank={pub?.bank ?? ZERO}
		bind:bankGive
		bind:bankTake
		{bankReady}
		{setSide}
		onsendOffer={sendOffer}
		onsendBank={sendBank}
	/>
{/snippet}

{#snippet seatOffers(s: number)}
	{#each offersOf(s) as o (o.id)}{@render offerCard(o)}{/each}
{/snippet}

<!-- the other players' side of the table, beside the board on wide screens -->
{#snippet side()}
	{#if pub}
		{#if trading && wide.current && !sideMode}
			<div class="composer" in:fade={{ duration: 120 * motion }}>
				<div class="mb-2 flex items-center">
					<h3 class="flex-1 text-sm font-semibold">Trade</h3>
					<button class="btn-ghost btn-sm h-11" onclick={() => (trading = false)}>Close</button>
				</div>
				{@render tradeForm()}
			</div>
		{/if}
		{#each others as s (s)}
			{@const theirs = offersOf(s)}
			<OpponentMat
				pulse={pulseOf(s)}
				mat={mats[s]}
				name={name(s)}
				avatar={avatar(s)}
				bot={isBot(s)}
				online={isBot(s) || online(s)}
				turn={s === pub.current}
				over={phase === 'over'}
				status={seatStatus(s)}
				event={lastDone.get(s) ?? null}
				onclick={canOffer(s) ? () => startTrade(s) : undefined}
				action="Offer {name(s)} a trade"
				notes={theirs.length}
			>
				{@render seatOffers(s)}
			</OpponentMat>
		{/each}
		{#each openOffers as o (o.id)}{@render offerCard(o)}{/each}
	{/if}
{/snippet}

{#snippet panel(_id: string)}
	{#if !pub}
		<p class="text-sm text-ink-soft">The table is being set up.</p>
	{:else}
		{#if !wide.current}
			<div class="flex min-h-11 items-center gap-2">
				<h3 class="flex-1 text-sm font-semibold">Offers</h3>
			</div>
			{#if book.ordered.length}
				<div class="mt-2 space-y-2">
					{#each book.ordered as o (o.id)}{@render offerCard(o)}{/each}
				</div>
			{:else}
				<p class="mt-1 text-sm text-ink-soft">
					{second
						? `A second turn: ${name(pub.current)} trades only with the bank.`
						: phase === 'main'
							? 'No open offers. Only the player whose turn it is trades with others.'
							: 'Trading opens after the roll.'}
				</p>
			{/if}
		{/if}

		<h3 class="text-sm font-semibold" class:mt-6={!wide.current}>What happened</h3>
		{#if log.length}
			<ol class="mt-2 space-y-0.5 text-sm">
				{#each log as e (e.key)}
					<li class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2">{e.text}</li>
				{/each}
			</ol>
		{:else}
			<p class="mt-1 text-sm text-ink-soft">Nothing yet.</p>
		{/if}

		<details class="more mt-6">
			<summary class="text-sm font-semibold">Players and seat codes</summary>
			<div class="mt-1"><PlayersPanel {watch} {seats} /></div>
		</details>
	{/if}
{/snippet}

{#snippet aid()}
	{#if pub}
		<section class="mb-6">
			<h3 class="text-sm font-semibold">The bank</h3>
			<p class="mt-1 flex flex-wrap items-center gap-2 text-sm">
				{#each pub.bank.slice(0, goods.length) as n, r (r)}<Resource
						resource={r}
						count={n}
						size="sm"
					/>{/each}
				<span class="ml-1 text-xs text-ink-soft">
					{ash
						? `Progress decks: Trade ${ash.decks[0]}, Politics ${ash.decks[1]}, Science ${ash.decks[2]} · ${plural(ash.shieldsLeft, 'Shield')} left`
						: `${pub.devDeck} development cards left`}
				</span>
			</p>
		</section>
	{/if}
	<Reference
		island={pub?.island}
		expansions={pub?.expansions}
		scenario={pub?.tidewild?.scenario ?? null}
		win={pub?.tidewild?.winPoints ?? null}
	/>
{/snippet}

{#snippet rules()}
	{#if isTide && isAsh}
		<TideWithAsh />
		<h2 class="mt-10 mb-4 text-xl font-semibold">Tidewild</h2>
	{/if}
	{#if isTide}
		<TideHowToPlay />
	{/if}
	{#if isAsh}
		{#if isTide}<h2 class="mt-10 mb-4 text-xl font-semibold">Ashfleet</h2>{/if}
		<AshHowToPlay />
	{/if}
	{#if isAsh || isTide}
		<h2 class="mt-10 mb-4 text-xl font-semibold">The base game</h2>
	{/if}
	<HowToPlay />
{/snippet}

{#snippet notice()}
	<StallNotice {watch} />
{/snippet}

{#snippet promptAction()}
	{#if ashUi.target && myTurn}
		{#if ashUi.target.kind === 'card' && ashUi.target.use === 'armourer' && ashUi.target.picks.length}
			{@const t = ashUi.target}
			<PromptAction
				label="Done"
				disabled={rs.busy}
				onclick={() => ashUi.useCard(t.card, 'armourer', t.picks)}
			/>
		{:else}
			<PromptAction label="Cancel" quiet onclick={() => ashUi.clear()} />
		{/if}
	{:else if tideUi.target && myTurn}
		<PromptAction label="Cancel" quiet onclick={() => tideUi.clear()} />
	{:else if pending.last}
		<StagedActions
			label={pending.last.label}
			disabled={rs.busy}
			onconfirm={confirmPending}
			onundo={cancelPending}
			undo="cancel"
		/>
	{:else if routeChoice}
		<PromptAction
			label={seaRoute ? 'Road instead' : 'Ship instead'}
			quiet
			onclick={() => (seaRoute = !seaRoute)}
		/>
	{:else if canClaim}
		<PromptAction label="Win" disabled={rs.busy} onclick={claim} />
	{:else if can('roll')}
		<PromptAction label="Roll" disabled={rs.busy} onclick={() => send({ type: 'roll' })} />
	{:else if owe && can('discard')}
		{#if total(discarding)}
			<PromptAction label="Clear" quiet onclick={() => (discarding = [...ZERO])} />
		{/if}
		<PromptAction
			label="Discard {total(discarding)}/{owe}"
			disabled={total(discarding) !== owe || rs.busy}
			onclick={discard}
		/>
	{:else if can('stopRoads')}
		<PromptAction label="Done" disabled={rs.busy} onclick={() => send({ type: 'stopRoads' })} />
	{:else if main && mode}
		<PromptAction label="Cancel" quiet onclick={() => (mode = null)} />
	{:else if main && can('end')}
		<PromptAction label="End turn" disabled={rs.busy} onclick={() => send({ type: 'end' })} />
	{:else if openingCorner !== null}
		<PromptAction label="Back" quiet onclick={() => (openingCorner = null)} />
	{/if}
{/snippet}

{#snippet cityAside()}
	{#if pub && priv && ash}
		<CityCompact ui={ashUi} {pub} {me} {have} busy={rs.busy} {myTurn} {name} />
	{/if}
{/snippet}

{#snippet cityButton()}
	<button class="city-btn" onclick={() => (city = true)}>
		<Icon name="shield" size={15} />
		<span class="text-xs font-semibold">City</span>
		{#if priv?.ashfleet?.held.length}<span class="badge">{priv.ashfleet.held.length}</span>{/if}
	</button>
{/snippet}

<!-- what happens now: under the board beside your column, else at the top of your mat -->
{#snippet whatNow()}
	<Prompt
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={status.tone === 'wait' ? watch.waiting : []}
		{steps}
		big
		urgency={urgency({
			tone: status.tone,
			phase,
			myTurn,
			confirming: !!pending.last || !!picking,
			canClaim,
			busy: rs.busy
		})}
		action={settled || rs.busy ? promptAction : undefined}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet myMat(placement: 'bottom' | 'side')}
	<PlayerMat
		{placement}
		prompt={placement === 'bottom' ? whatNow : undefined}
		floatIn="mat"
		mat={mats[me] ?? null}
		name={name(me)}
		avatar={avatar(me)}
		aside={isAsh && wide.current ? cityAside : undefined}
		extra={isAsh && !wide.current ? cityButton : undefined}
		floating={robberHex !== null ||
			!!choosing ||
			veinOwed > 0 ||
			ashChooser ||
			((book.toMe.length > 0 || book.toPick.length > 0) && !wide.current) ||
			(trading && placement === 'side')}
	>
		{#snippet float()}
			{#if ashChooser && pub && priv}
				<AshChoice ui={ashUi} {pub} {priv} {me} {have} busy={rs.busy} {send} {name} />
			{:else if veinOwed > 0}
				<div class="chooser">
					<p class="text-sm font-medium">Ember vein: take {veinOwed}</p>
					<ResourcePicker
						goods={RESOURCES.map((_, r) => r)}
						value={veinPicks}
						onchange={(next) => (veinPicks = next)}
						max={pub?.bank ?? ZERO}
						cap={veinOwed}
						tone="in"
						label="Resources to take"
						busy={rs.busy}
					>
						{#snippet confirm()}
							<button
								class="btn-primary h-11"
								disabled={rs.busy || total(veinPicks) !== veinOwed}
								onclick={() => {
									const goods = pickList(veinPicks);
									veinPicks = [...ZERO];
									void send({ type: 'tide', act: { type: 'pick', goods } });
								}}
							>
								Take
							</button>
						{/snippet}
					</ResourcePicker>
				</div>
			{:else if robberHex !== null}
				<div class="chooser">
					<p class="text-sm font-medium">Take a card from</p>
					<div class="flex flex-wrap justify-center gap-2">
						{#each victimsAt(robberHex) as v (v)}
							<button
								class="btn-secondary h-11"
								disabled={rs.busy}
								onclick={() => {
									const h = robberHex as number;
									robberHex = null;
									void send(thief(h, v));
								}}
							>
								<SeatMark seat={v} size={12} />{name(v)} · {pub?.players[v].cards ?? 0} cards
							</button>
						{/each}
						<button class="btn-ghost h-11" onclick={() => (robberHex = null)}>Another hex</button>
					</div>
				</div>
			{:else if choosing}
				{@const c = choosing}
				<div class="chooser">
					<p class="text-sm font-medium">
						{c.dev === 'harvest' ? 'Harvest: take two from the bank' : 'Corner: which resource?'}
					</p>
					<ResourcePicker
						goods={RESOURCES.map((_, r) => r)}
						value={c.picks}
						onchange={(picks) => (choosing = { ...c, picks })}
						max={c.dev === 'harvest' ? (pub?.bank ?? ZERO) : RESOURCES.map(() => 1)}
						cap={choosingNeed}
						tone="in"
						label={c.dev === 'harvest' ? 'Resources to take' : 'Resource to corner'}
						busy={rs.busy}
						bare
					>
						{#snippet confirm()}
							<button class="btn-ghost h-11" onclick={() => (choosing = null)}>Cancel</button>
							<button
								class="btn-primary h-11"
								disabled={rs.busy || total(c.picks) !== choosingNeed}
								onclick={confirmChoosing}
							>
								{c.dev === 'harvest'
									? 'Take'
									: `Corner ${(RESOURCE_NAMES[c.picks.findIndex((n) => n > 0)] ?? '').toLowerCase()}`.trim()}
							</button>
						{/snippet}
					</ResourcePicker>
				</div>
			{:else if book.toMe.length && !wide.current}
				<div class="w-full max-w-md">{@render offerCard(book.toMe[0], true)}</div>
			{:else if book.toPick.length && !wide.current}
				<div class="w-full max-w-md">{@render offerCard(book.toPick[0], true)}</div>
			{:else if trading && placement === 'side'}
				<div class="composer" in:fade={{ duration: 120 * motion }}>
					<div class="mb-2 flex items-center">
						<h3 class="flex-1 text-sm font-semibold">Trade</h3>
						<button class="btn-ghost btn-sm h-11" onclick={() => (trading = false)}>Close</button>
					</div>
					{@render tradeForm()}
				</div>
			{/if}
		{/snippet}
		{#snippet hand()}
			{#if pub && priv && phase !== 'laying'}
				<!-- what you hold: one row, always (in the column: a grid, then your cards) -->
				<div
					class={placement === 'side'
						? 'flex w-full flex-col items-center gap-2'
						: 'mx-auto flex w-full max-w-3xl items-end justify-center gap-x-4 px-1'}
				>
					<ul
						class={placement === 'side'
							? `hand-grid ${isAsh ? 'four' : ''}`
							: `flex shrink-0 pt-2 ${isAsh ? 'tight gap-1' : 'gap-2'}`}
						aria-label="Your resources"
					>
						{#each goods as _, r (r)}
							<li data-good={r}>
								{#if owe}
									<button
										class="res-btn"
										aria-label="Discard {aGood(r)} ({discarding[r]} picked of {have[r]})"
										disabled={rs.busy || have[r] === 0}
										onclick={() => toggleDiscard(r)}
									>
										<Resource
											resource={r}
											size="md"
											count={have[r]}
											faint={have[r] === 0}
											change={changeOf(r)}
										/>
										{#if discarding[r]}<span class="drop">−{discarding[r]}</span>{/if}
									</button>
								{:else}
									<!-- the same box as the discard button, so a 7 doesn't move the board -->
									<span class="res-btn">
										<Resource
											resource={r}
											size="md"
											count={have[r]}
											faint={have[r] === 0}
											change={changeOf(r)}
										/>
									</span>
								{/if}
							</li>
						{/each}
					</ul>

					{#if priv.devs.length}
						<ul
							class={placement === 'side'
								? 'flex flex-wrap justify-center gap-1.5'
								: 'swipe flex min-w-0 gap-1.5 pt-2'}
							aria-label="Your development cards"
							data-dev-hand
						>
							{#each priv.devs as d (d.card)}
								<li class="shrink-0" class:dealt={d.fresh}>
									<button
										class="dev"
										class:relic={d.dev === 'relic'}
										class:blocked={!playable(d)}
										aria-label="{d.dev ? DEV_NAMES[d.dev] : 'Card'}: open card"
										disabled={!d.dev}
										onclick={() => (viewingDev = d.card)}
									>
										<span class="back" aria-hidden="true">
											{#if d.dev}
												<svg
													viewBox="0 0 24 24"
													width="20"
													height="20"
													fill="none"
													stroke="currentColor"
													stroke-width="1.8"
													stroke-linejoin="round"
													stroke-linecap="round"
													aria-hidden="true"
												>
													<path d={DEV_ICONS[d.dev]} />
												</svg>
											{/if}
										</span>
										<span class="text-sm font-semibold whitespace-nowrap">
											{d.dev ? DEV_NAMES[d.dev as Dev] : '?'}
										</span>
										{#if d.fresh}<span class="sr-only">(bought this turn)</span>{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}
		{/snippet}
		{#snippet actions()}
			{#if pub && priv && phase !== 'laying'}
				<ActionBar
					items={actionItems}
					costView={costChips}
					artView={buildArt}
					label="What you can do"
					grid={placement === 'side'}
				/>
			{/if}
		{/snippet}
	</PlayerMat>
{/snippet}

{#snippet mine()}
	{@render myMat('side')}
{/snippet}

<GameShell
	title="Emberholm"
	expansions={expansionNames}
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[{ id: 'table', label: 'Log', icon: 'list' }]}
	{panel}
	{aid}
	{rules}
	{side}
	mine={sideMode ? mine : undefined}
	mineClass={isAsh ? 'w-[24rem] 2xl:w-[27rem]' : 'w-[22rem] 2xl:w-[24rem]'}
	railClass={sideMode ? 'w-80 2xl:w-96' : 'w-96 xl:w-[26rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="eh-stage flex min-h-0 flex-1 flex-col">
		<Flights {flights} />
		<p class="sr-only" aria-live="polite">{happen.said}</p>
		{#if !wide.current}
			<!-- phones: the other players' side of the table, as a strip above the board -->
			<div class="top flex items-center gap-2 px-2 pt-2">
				{#if pub}
					<ul class="strip swipe flex min-w-0 flex-1 gap-2 py-2" aria-label="The other players">
						{#each others as s (s)}
							<li>
								<OpponentMat
									variant="mini"
									pulse={pulseOf(s)}
									mat={mats[s]}
									name={name(s)}
									avatar={avatar(s)}
									bot={isBot(s)}
									online={isBot(s) || online(s)}
									turn={s === pub.current}
									over={phase === 'over'}
									status={seatStatus(s)}
									notes={offersOf(s).length}
									onclick={() => (peek = s)}
								/>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}

		<div class="flex min-h-0 flex-1">
			<!-- the island, in a sea that fills whatever room there is -->
			<div
				data-board
				class="relative min-h-0 min-w-0 flex-1 overflow-hidden"
				bind:clientWidth={seaW}
				bind:clientHeight={seaH}
			>
				<SeaHud
					dice={{
						dice,
						ash: isAsh,
						face: ash?.event ?? null,
						gate:
							gate && dice
								? {
										ring: `var(--ash-${gate.track})`,
										title: `Red ${dice[1]}: ${TRACK_NAMES[gate.track]} level ${gate.level} or more draws a card`
									}
								: null,
						tumbling,
						rollKey,
						caption: phase === 'opening' ? 'Opening' : `Turn ${pub?.turn ?? 0}`,
						label: rollLabel
					}}
					fleet={isAsh ? ash : null}
					width={seaW}
					bind:keep={hud}
				/>
				<RollOverlay
					rolling={happen.rolling}
					ash={isAsh}
					who={!happen.rolling
						? ''
						: happen.rolling.beat.seat === me
							? 'You'
							: name(happen.rolling.beat.seat)}
				/>
				<LandingOverlay landing={happen.landing} {me} {name} />
				{#if happen.short.length}
					<span
						class="short"
						style:bottom={prefs.keepNews ? `${newsH + 14}px` : null}
						aria-hidden="true"
					>
						The bank is out of {happen.short.map((g) => GOODS[g]).join(' and ')}
					</span>
				{/if}
				{#if prefs.keepNews}
					<NewsSlot {news} bind:width={newsW} bind:height={newsH} />
				{/if}
				{#if pub && pub.terrain.length}
					<Board
						{seatSkin}
						map={mapOf(pub)}
						terrain={pub.terrain}
						tokens={pub.tokens}
						landings={pub.landings}
						robber={pub.robber}
						buildings={pub.buildings}
						roads={pub.roads}
						corners={boardCorners}
						sides={boardSides}
						hexes={boardHexes}
						picked={ashUi.spot ?? openingCorner}
						cornerNote={(c) => (ash ? ashNote(ash, pub.buildings, name, c) : '')}
						hexLabel={picking?.hexLabel ??
							(isTide ? 'Move the robber or corsair to' : 'Move the robber to')}
						sideLabel={picking?.sideLabel ?? (isTide ? 'Route on' : 'Road on')}
						ghost={pending.last?.ghost ?? null}
						rolled={(phase === 'main' || phase === 'roll') && !tumbling ? lastRoll : null}
						paying={happen.paying}
						{fresh}
						{oncorner}
						{onside}
						{onhex}
						{name}
						sea={{ w: seaW, h: seaH, keep: keepOut }}
						class="absolute inset-0 h-full w-full"
					>
						{#snippet under(geo)}
							{#if ash}<AshLayer
									{geo}
									part="under"
									{ash}
									buildings={pub.buildings}
									{seatSkin}
								/>{/if}
							{#if tide}<SeaLayer {geo} part="under" {tide} {seatSkin} />{/if}
						{/snippet}
						{#snippet over(geo)}
							<YieldChips {geo} yields={happen.yields} />
							{#if ash}<AshLayer
									{geo}
									part="over"
									{ash}
									buildings={pub.buildings}
									{seatSkin}
								/>{/if}
							{#if happen.burning.length}
								<Burning {geo} burning={happen.burning} who={(s) => (s === me ? 'You' : name(s))} />
							{/if}
							{#if tide}
								<SeaLayer {geo} part="over" {tide} ghost={pending.last?.ghost ?? null} {seatSkin} />
							{/if}
						{/snippet}
					</Board>
				{/if}
			</div>
		</div>

		{#if sideMode}
			<UnderBoard>{@render whatNow()}</UnderBoard>
		{:else}
			<!-- your side of the table: what happens now, what you hold, what you can do -->
			{@render myMat('bottom')}
		{/if}
	</div>

	{#if openDev?.dev}
		{@const d = openDev}
		{@const dev = openDev.dev}
		<ReadCard
			bind:open={() => viewingDev !== null, (v) => (viewingDev = v ? viewingDev : null)}
			name={DEV_NAMES[dev]}
			kind="Development card"
			text={DEV_TEXT[dev]}
			when={DEV_WHEN[dev]}
			icon={DEV_ICONS[dev]}
			color="var(--back-a)"
			why={devWhy(d)}
			playable={dev !== 'relic'}
			busy={rs.busy}
			onplay={(
				(card) => () =>
					playById(card)
			)(d.card)}
		/>
	{/if}
	{#if pub && ashUi.viewing}
		{@const v = ashUi.viewing}
		{@const t = PROGRESS_TRACK[v.kind]}
		<ReadCard
			bind:open={() => ashUi.viewing !== null, (o) => (ashUi.viewing = o ? ashUi.viewing : null)}
			name={PROGRESS_NAMES[v.kind]}
			kind="{TRACK_NAMES[t]} card"
			text={PROGRESS_TEXT[v.kind]}
			when={v.kind === 'augury'
				? 'On your turn, before you roll.'
				: 'On your turn, after rolling. Play as many as you like.'}
			icon={TRACK_ICONS[t]}
			color="var(--ash-{t})"
			why={cardWhy({ pub, me, have, busy: rs.busy, myTurn, moves: ashUi.moves }, v.card, v.kind)}
			busy={rs.busy}
			onplay={(
				(card, kind) => () =>
					ashUi.play(card, kind)
			)(v.card, v.kind)}
		/>
	{/if}
	{#if pub && peek !== null}
		{@const s = peek}
		<Sheet bind:open={() => peek !== null, (v) => (peek = v ? peek : null)} title={name(s)}>
			<OpponentMat
				pulse={pulseOf(s)}
				mat={mats[s]}
				name={name(s)}
				avatar={avatar(s)}
				bot={isBot(s)}
				online={isBot(s) || online(s)}
				turn={s === pub.current}
				over={phase === 'over'}
				status={seatStatus(s)}
				event={lastDone.get(s) ?? null}
				notes={offersOf(s).length}
			>
				{@render seatOffers(s)}
			</OpponentMat>
			{#if canOffer(s)}
				<button
					class="btn-accent mt-3 h-11 w-full"
					onclick={() => {
						peek = null;
						startTrade(s);
					}}
				>
					<Icon name="swap" size={16} /> Offer {name(s)} a trade
				</button>
			{/if}
		</Sheet>
	{/if}

	<Sheet bind:open={() => trading && !wide.current, (v) => (trading = v)} title="Trade">
		{@render tradeForm()}
	</Sheet>

	{#if ash && pub && priv}
		<Sheet bind:open={() => city && !wide.current, (v) => (city = v)} title="Your cities">
			<City
				ui={ashUi}
				{pub}
				{me}
				{have}
				busy={rs.busy}
				{myTurn}
				{name}
				onboard={() => (city = false)}
			/>
		</Sheet>
	{/if}

	{#if ending}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			{breakdown}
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
		--table-2: var(--eh-sea-2);
		background: var(--eh-sea-2);
		color: var(--ink);
	}
	/* in the column: your goods as a grid of equal cells */
	.hand-grid {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		width: 100%;
		justify-items: center;
		gap: 0.25rem;
		padding-top: 0.5rem;
	}
	.hand-grid.four {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		row-gap: 0.6rem;
	}
	.city-btn {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.3rem;
		margin-block: -0.5rem;
		border-radius: 999px;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0 0.7rem;
		color: var(--ink);
	}
	.city-btn .badge {
		display: inline-grid;
		min-width: 1.1rem;
		height: 1.1rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.68rem;
		font-weight: 700;
	}
	.short {
		position: absolute;
		bottom: 0.75rem;
		left: 50%;
		z-index: 15;
		translate: -50% 0;
		border-radius: 999px;
		background: var(--surface);
		padding: 0.2rem 0.75rem;
		font-size: 0.8rem;
		font-weight: 600;
		box-shadow: var(--shadow-float);
		white-space: nowrap;
		pointer-events: none;
	}
	.res-btn {
		position: relative;
		display: inline-grid;
		min-width: 2.75rem;
		min-height: 2.75rem;
		place-items: center;
		border-radius: 0.6rem;
		padding: 0.15rem;
	}
	.res-btn:disabled {
		cursor: default;
	}
	.drop {
		position: absolute;
		top: -0.4rem;
		left: -0.3rem;
		border-radius: 999px;
		background: var(--danger);
		padding: 0 0.35rem;
		color: var(--danger-ink);
		font-size: 0.72rem;
		font-weight: 750;
	}
	/* a card bought this turn is dealt into the row (where its flight lands) */
	@media (prefers-reduced-motion: no-preference) {
		.dealt {
			animation: dealt 0.5s cubic-bezier(0.3, 1.5, 0.5, 1) 0.7s both;
		}
	}
	@keyframes dealt {
		from {
			opacity: 0;
			transform: translateY(-0.5rem) scale(0.7);
		}
	}
	/* a development card in your hand: as tall as a resource card, with the deck's back as its
	   face strip, so it reads as a card you hold (and stands out from the buttons around it) */
	.dev {
		display: flex;
		height: 3.125rem;
		align-items: stretch;
		gap: 0.55rem;
		overflow: hidden;
		border-radius: 0.6rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0 0.75rem 0 0;
		color: var(--ink);
		box-shadow: var(--shadow-card);
		transition:
			transform 0.15s,
			border-color 0.15s;
	}
	.dev .back {
		display: grid;
		width: 2rem;
		flex: none;
		place-items: center;
		background: linear-gradient(160deg, var(--back-a), var(--back-b));
		color: white;
	}
	.dev > .text-sm {
		align-self: center;
	}
	.dev.relic {
		border-style: dashed;
	}
	.dev.blocked {
		box-shadow: none;
	}
	.dev.blocked:not(.relic) .back {
		opacity: 0.6;
	}
	.dev:hover:not(:disabled) {
		border-color: var(--accent);
	}
	@media (prefers-reduced-motion: no-preference) {
		.dev:hover:not(:disabled) {
			transform: translateY(-2px);
		}
	}
	.top {
		min-height: 2.75rem;
	}
	.strip {
		padding-inline: 0.15rem;
	}
	.swipe {
		overflow-x: auto;
		scrollbar-width: none;
	}
	.swipe::-webkit-scrollbar {
		display: none;
	}
	/* in your mat, in the place of your hand and actions: no card of its own */
	.chooser {
		display: flex;
		width: 100%;
		max-width: 30rem;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
	}
	.composer {
		border-radius: 1rem;
		border: 1.5px solid var(--accent);
		background: var(--surface);
		padding: 0.75rem;
	}
	.more summary {
		display: flex;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
	}
	/* Ashfleet's eight goods fit a 390px phone: each tile is its own 40px wide. */
	.tight .res-btn {
		min-width: 0;
		padding-inline: 0;
	}
</style>
