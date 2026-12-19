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
	import Board from './Board.svelte';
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
	import HowToPlay from './HowToPlay.svelte';
	import Reference from './Reference.svelte';
	import HexThumb from './HexThumb.svelte';
	import Resource from './Resource.svelte';
	import ResourcePicker from './ResourcePicker.svelte';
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
	import EmberCard from './EmberCard.svelte';
	import { cardWhy } from './ashfleet/reasons.js';
	import { PROGRESS_TRACK } from './ashfleet/tracks.js';
	import Flights from '#lib/design/table/Flights.svelte';
	import { pulseOf as pulse } from '#lib/design/table/pulse.js';
	import type { DeltaPart, DeltaPulse } from '#lib/design/table/Delta.svelte';
	import { Happenings, TIMING, type Flight, type Part } from './events.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { throttle } from '#lib/audio/cue.js';
	import { cue, useSounds } from '#lib/games/sounds.svelte.js';
	import { useBed } from '#lib/audio/beds.svelte.js';
	import { eventCues, PACK } from './sounds.js';
	import FxLayer from '#lib/fx/FxLayer.svelte';
	import { FxPlayer } from '#lib/fx/fx.svelte.js';
	import { eventsFx } from '../beats.js';
	import { fxOfEvents } from './fx.js';
	import { ashNote } from './ashfleet/note.js';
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

	import { Moves, type Mode } from './moves.svelte.js';
	import { Hand } from './hand.svelte.js';
	import { Trade } from './trade.svelte.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import { hintOf, statusOf, stepsOf, type PromptCtx } from './prompt.js';
	import { actionItems as itemsOf } from './actions.js';
	import { flightViews, partLook } from './looks.js';
	import { paint } from './paint.js';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import { panelOf } from '#lib/design/table/panel.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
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
	let city = $state(untrack(() => openCity));
	/** The updates you keep until you've read them (`prefs.keepNews`). */
	const news = new News();
	/** What just happened, shown where it happened for a moment (`events.svelte.ts`). */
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
	// the shore under it all, and the music dipping while the dice are up
	useBed('emberholm', () => happen.rolling !== null);
	/** The pixel effects over the board (docs/fx.md, `fx.ts`); `FxLayer` draws them. */
	const fxPlayer = new FxPlayer();
	/** Each Tidewild goal's painted spot (`PaintedTide`), for its tally in the panels. */
	const GOAL_PIECE = { weavers: 'loom', kin: 'kin', works: 'works-5', keeps: 'keep' } as const;
	/** A panel's settlement, city and road counts show the seat's painted piece. */
	const piecePic = (seat: number) => (id: string) => {
		const root = artRoot('emberholm', watch.art);
		if (id === 'settlement' || id === 'city' || id === 'road') return paint.piece(root, id, seat);
		// Ashfleet: guard strength as a militia, the tracks as their die faces, Shields as a shield
		if (id === 'guards') return paint.piece(root, 'militia', seat);
		if (id === 'trade' || id === 'politics' || id === 'science')
			return paint.part(root, `event-${id}`);
		if (id === 'shields') return paint.part(root, 'shield');
		// Tidewild: ships as the seat's ship, a goal's tally as its spot
		if (id === 'ships') return paint.piece(root, 'ship', seat);
		const goal = pub?.tidewild?.goal?.goal;
		if (id === 'goal' && goal) return paint.part(root, GOAL_PIECE[goal]);
		return undefined;
	};
	$effect(() => () => fxPlayer.clear());
	/**
	 * Sounds for what no beat shows (building, the robber, played cards, the end), and your turn;
	 * with them the same events' effects, unless a catch-up brings too many at once.
	 */
	useSounds({
		packs: [PACK],
		myTurn: () => myTurn,
		view: () => pub ?? null,
		map: (events) => {
			if (eventsFx(events.length)) fxPlayer.playAll(fxOfEvents(events), pub?.seq ?? 0);
			return eventCues(events, me, pub?.seats ?? 0);
		}
	});
	$effect(() => {
		const p = pub;
		// your hand once every card in it is known: names a card stolen from or by you, for you
		const hand = priv && priv.hand.every((h) => h.resource !== null) ? priv.counts : null;
		untrack(() => happen.feed(p, me, hand));
	});
	$effect(() => () => happen.stop());
	/** How your count of good `r` just changed, shown in its tile's pip. */
	function changeOf(r: number) {
		const m = happen.mine;
		return m?.counts[r] ? { n: m.counts[r], key: m.id, delay: m.delay, hold: m.hold } : null;
	}
	const pulseOf = (seat: number): DeltaPulse | null => pulse(happen.gains[seat], partLook);
	const flights = $derived(flightViews(happen.flights, pub, me, artRoot('emberholm', watch.art)));

	// ---- the Tidewild expansion -----------------------------------------------------------------

	const isTide = $derived(!!pub?.expansions.includes('tidewild'));
	const tide = $derived(pub?.tidewild ?? null);
	const tideUi = new TideUi({
		pub: () => pub,
		priv: () => priv,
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
			priv: () => priv,
			legal: () => legal,
			me: () => me,
			myTurn: () => myTurn,
			busy: () => rs.busy,
			send: (a) => void send(a)
		},
		ashUi,
		tideUi
	);
	const pending = moves.pending;
	const main = $derived(moves.main);
	const picking = $derived(moves.picking);
	const boardAsk = $derived(moves.boardAsk);
	const opening = $derived(moves.opening);
	const routeChoice = $derived(moves.routeChoice);
	/** Your hand: discards, development cards, ember-vein picks. */
	const held = new Hand({
		pub: () => pub,
		priv: () => priv,
		legal: () => legal,
		me: () => me,
		myTurn: () => myTurn,
		send: (a) => void send(a)
	});
	const owe = $derived(held.owe);
	const canClaim = $derived(held.canClaim);
	const veinOwed = $derived(held.veinOwed);

	const wide = new MediaQuery('(min-width: 1024px)');
	/** Your mat in a column left of the board (wide landscape windows), else below it. */
	const sideMode = $derived(sideMat.current);
	const trade = new Trade({
		pub: () => pub,
		priv: () => priv,
		me: () => me,
		myTurn: () => myTurn,
		busy: () => rs.busy,
		wide: () => wide.current,
		goods: () => goods,
		name,
		send: (a) => void send(a)
	});
	const tutorial = useTutorial();
	const tutUi = $derived(
		tutorial?.active
			? (tutorial.guard?.ui as
					| {
							corner?: number;
							side?: number;
							hex?: number;
							mode?: Mode;
							buy?: boolean;
							trade?: boolean;
							dev?: Dev;
					  }
					| undefined)
			: undefined
	);
	$effect(() => {
		if (!tutorial?.active) return;
		const draft = {
			openingCorner: moves.openingCorner,
			mode: moves.mode,
			pending: !!pending.last,
			viewingDev: held.openDev?.dev ?? null,
			tradeOpen: trade.open,
			bankGive: trade.bankGive,
			bankTake: trade.bankTake
		};
		untrack(() => tutorial.reportDraft(draft));
	});
	function tutCorner(c: number) {
		if (tutorial?.active) {
			if (!tutorial.interactive || (tutUi?.corner !== undefined && tutUi.corner !== c)) {
				tutorial.nudge();
				return;
			}
		}
		moves.oncorner(c);
	}
	function tutSide(s: number) {
		if (tutorial?.active) {
			if (!tutorial.interactive || (tutUi?.side !== undefined && tutUi.side !== s)) {
				tutorial.nudge();
				return;
			}
		}
		moves.onside(s);
	}
	function tutHex(h: number) {
		if (tutorial?.active) {
			if (!tutorial.interactive || (tutUi?.hex !== undefined && tutUi.hex !== h)) {
				tutorial.nudge();
				return;
			}
		}
		moves.onhex(h);
	}
	function tutStartMode(m: Mode) {
		if (tutorial?.active) {
			if (!tutorial.interactive || (tutUi?.mode !== undefined && tutUi.mode !== m)) {
				tutorial.nudge();
				return;
			}
		}
		moves.startMode(m);
	}
	function tutBuy() {
		if (tutorial?.active) {
			if (!tutorial.interactive || !tutUi?.buy) {
				tutorial.nudge();
				return;
			}
		}
		moves.buy();
	}
	function tutToggleTrade(offerTo: number | null) {
		if (tutorial?.active) {
			if (!tutorial.interactive || !tutUi?.trade) {
				tutorial.nudge();
				return;
			}
		}
		if (trade.open && wide.current) trade.open = false;
		else trade.start(offerTo);
	}
	function tutOpenDev(d: DevCard) {
		if (tutorial?.active) {
			if (!tutorial.interactive || (tutUi?.dev !== undefined && tutUi.dev !== d.dev)) {
				tutorial.nudge();
				return;
			}
		}
		held.viewingDev = d.card;
	}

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

	// ---- what the prompt says (prompt.ts) and what you can do (actions.ts) ------------------------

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
			canClaim,
			owe,
			discardPicked: total(held.discarding),
			handLimit: handLimitOf(pub, me),
			robberPicking: moves.robberHex !== null,
			veinOwed,
			toMe: book.toMe.length,
			toMeByName: book.toMe.some((o) => o.to === me),
			pickLine: book.pickLine,
			wide: wide.current,
			heldProgress: priv?.ashfleet?.held.length ?? 0,
			others,
			name,
			ashStatus: () => ashStatus(others)
		};
	});
	const hint = $derived(promptCtx ? hintOf(promptCtx) : '');
	const steps = $derived(promptCtx ? stepsOf(promptCtx) : []);
	const status = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			shuffling: phase === 'laying' ? 'Shuffling the development cards' : 'Shuffling a hand',
			revealing: phase === 'laying' ? 'Dealing' : 'Showing cards',
			drawing: phase === 'laying' ? 'Laying out the island' : 'Rolling'
		});
		if (shared || !promptCtx) return shared ?? work('Setting up the table');
		return statusOf(promptCtx);
	});

	const whyTrade = $derived.by((): string | null => {
		if (trade.canTrade && !rs.busy) return null;
		if (rs.busy) return 'Sending';
		if (second) return myTurn ? 'Only bank trades on a second turn' : 'No trades on a second turn';
		if (phase === 'roll' || phase === 'opening') return 'Trade after the roll';
		return 'Finish this step first';
	});
	const actionItems = $derived.by((): ActionItem[] => {
		if (!pub || !priv) return [];
		const goal = tide?.goal;
		const offerTo = trade.canTrade && !myTurn ? pub.current : null;
		const solo = (keep: typeof tideUi | null, go: () => void) => () => (moves.solo(keep), go());
		return itemsOf({
			phase,
			myTurn,
			main,
			busy: rs.busy,
			have,
			canBuy: can('buy'),
			isAsh,
			isTide,
			wide: wide.current,
			mode: moves.mode,
			targets: (m) => moves.targetsFor(m),
			startMode: (m) => tutStartMode(m),
			buy: () => tutBuy(),
			guards: { ready: guardsReady, raising: ashUi.target?.kind === 'raise', show: showGuards },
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
				: null,
			trade: {
				why: whyTrade,
				open: trade.open,
				offerTo,
				name,
				toggle: () => tutToggleTrade(offerTo)
			}
		});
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

	provideArt(() => artRoot('emberholm', watch.art));
	/** Each development card's painting (`cards/<name>.webp`). */
	const DEV_ART: Record<Dev, string> = {
		knight: 'knight',
		trailblazers: 'trailblazers',
		harvest: 'harvest',
		corner: 'market',
		relic: 'relic'
	};
	/** Something to answer floats over your hand (a chooser, an offer to you, the trade form). */
	const floatingIn = (placement: 'bottom' | 'side') =>
		moves.robberHex !== null ||
		!!held.choosing ||
		veinOwed > 0 ||
		ashChooser ||
		((book.toMe.length > 0 || book.toPick.length > 0) && !wide.current) ||
		(trade.open && placement === 'side');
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
		onaccept={(o) => trade.accept(o)}
		oncounter={(o) => trade.counter(o)}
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
		partners={trade.partners}
		bind:partner={trade.partner}
		{goods}
		{have}
		give={trade.give}
		want={trade.want}
		wantMax={trade.wantMax}
		offerReady={trade.offerReady}
		ratios={trade.ratios}
		bank={pub?.bank ?? ZERO}
		bind:bankGive={trade.bankGive}
		bind:bankTake={trade.bankTake}
		bankReady={trade.bankReady}
		setSide={(w, n) => trade.setSide(w, n)}
		onsendOffer={() => trade.sendOffer()}
		onsendBank={() => trade.sendBank()}
	/>
{/snippet}

{#snippet seatOffers(s: number)}
	{#each trade.offersOf(s) as o (o.id)}{@render offerCard(o)}{/each}
{/snippet}

<!-- the other players' side of the table, beside the board on wide screens -->
{#snippet side()}
	{#if pub}
		{#if trade.open && wide.current && !sideMode}
			<div class="composer" in:fade={{ duration: 120 * motion }}>
				<div class="mb-2 flex items-center">
					<h3 class="flex-1 text-sm font-semibold">Trade</h3>
					<button class="btn-ghost btn-sm h-11" onclick={() => (trade.open = false)}>Close</button>
				</div>
				{@render tradeForm()}
			</div>
		{/if}
		{#each others as s (s)}
			{@const theirs = trade.offersOf(s)}
			<div data-mat-seat={s} data-tut="seat:{s}">
				<SeatPanel
					compact
					{...panelOf(mats[s], undefined, piecePic(s))}
					name={name(s)}
					portrait={paint.piece(artRoot('emberholm', watch.art), 'settlement', s)}
					portraitBg="var(--plate-sunk)"
					bot={isBot(s)}
					online={isBot(s) || online(s)}
					turn={s === pub.current && phase !== 'over'}
					last={seatStatus(s) ?? lastDone.get(s) ?? null}
				>
					{#if theirs.length || trade.canOffer(s)}
						<div class="relative z-[2] flex flex-col gap-2">
							{@render seatOffers(s)}
							{#if trade.canOffer(s)}
								<button
									class="btn-ghost h-9 w-full justify-center text-xs"
									onclick={() => trade.start(s)}
								>
									<Icon name="swap" size={14} /> Offer {name(s)} a trade
								</button>
							{/if}
						</div>
					{/if}
				</SeatPanel>
			</div>
		{/each}
		{#each trade.openOffers as o (o.id)}{@render offerCard(o)}{/each}
	{/if}
{/snippet}

{#snippet panel(id: string)}
	{#if id === 'players'}
		<PlayersPanel {watch} {seats} />
	{:else if !pub}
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
	{/if}
{/snippet}

{#snippet bank()}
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
{/snippet}

<!-- the rulebook's Play page -->
{#snippet reference()}
	<Reference
		track={steps}
		seat={me}
		ash={isAsh}
		tide={pub?.tidewild?.scenario ?? null}
		win={pub?.tidewild?.winPoints ?? null}
	/>
	<div class="mt-8">{@render bank()}</div>
{/snippet}

{#snippet crest()}
	<HexThumb
		terrain="hills"
		token={8}
		buildings={[{ corner: 1, seat: me, city: true }]}
		size="3rem"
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
			onconfirm={() => moves.confirmPending()}
			onundo={() => moves.cancelPending()}
			undo="cancel"
		/>
	{:else if routeChoice}
		<PromptAction
			label={moves.seaRoute ? 'Road instead' : 'Ship instead'}
			quiet
			onclick={() => (moves.seaRoute = !moves.seaRoute)}
		/>
	{:else if canClaim}
		<PromptAction label="Win" tut="prompt-win" disabled={rs.busy} onclick={() => held.claim()} />
	{:else if can('roll')}
		<PromptAction
			label="Roll"
			tut="prompt-roll"
			disabled={rs.busy}
			onclick={() => send({ type: 'roll' })}
		/>
	{:else if owe && can('discard')}
		{#if total(held.discarding)}
			<PromptAction label="Clear" quiet onclick={() => (held.discarding = [...ZERO])} />
		{/if}
		<PromptAction
			label="Discard {total(held.discarding)}/{owe}"
			disabled={total(held.discarding) !== owe || rs.busy}
			onclick={() => held.discard()}
		/>
	{:else if can('stopRoads')}
		<PromptAction label="Done" disabled={rs.busy} onclick={() => send({ type: 'stopRoads' })} />
	{:else if main && moves.mode}
		<PromptAction label="Cancel" quiet onclick={() => (moves.mode = null)} />
	{:else if main && can('end')}
		<PromptAction
			label="End turn"
			tut="prompt-end"
			disabled={rs.busy}
			onclick={() => send({ type: 'end' })}
		/>
	{:else if moves.openingCorner !== null}
		<PromptAction label="Back" quiet onclick={() => (moves.openingCorner = null)} />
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

{#snippet floatBody(placement: 'bottom' | 'side')}
	{#if ashChooser && pub && priv}
		<AshChoice ui={ashUi} {pub} {priv} {me} {have} busy={rs.busy} {send} {name} />
	{:else if veinOwed > 0}
		<div class="chooser">
			<p class="text-sm font-medium">Ember vein: take {veinOwed}</p>
			<ResourcePicker
				goods={RESOURCES.map((_, r) => r)}
				value={held.veinPicks}
				onchange={(next) => (held.veinPicks = next)}
				max={pub?.bank ?? ZERO}
				cap={veinOwed}
				tone="in"
				label="Resources to take"
				busy={rs.busy}
			>
				{#snippet confirm()}
					<button
						class="btn-primary h-11"
						disabled={rs.busy || total(held.veinPicks) !== veinOwed}
						onclick={() => held.takeVein()}
					>
						Take
					</button>
				{/snippet}
			</ResourcePicker>
		</div>
	{:else if moves.robberHex !== null}
		<div class="chooser">
			<p class="text-sm font-medium">Take a card from</p>
			<div class="flex flex-wrap justify-center gap-2">
				{#each moves.victimsAt(moves.robberHex) as v (v)}
					<button
						class="btn-secondary h-11"
						disabled={rs.busy}
						onclick={() => {
							const h = moves.robberHex as number;
							moves.robberHex = null;
							void send(moves.thief(h, v));
						}}
					>
						<SeatMark seat={v} size={12} />{name(v)} · {pub?.players[v].cards ?? 0} cards
					</button>
				{/each}
				<button class="btn-ghost h-11" onclick={() => (moves.robberHex = null)}>
					Another hex
				</button>
			</div>
		</div>
	{:else if held.choosing}
		{@const c = held.choosing}
		<div class="chooser">
			<p class="text-sm font-medium">
				{c.dev === 'harvest' ? 'Harvest: take two from the bank' : 'Corner: which resource?'}
			</p>
			<ResourcePicker
				goods={RESOURCES.map((_, r) => r)}
				value={c.picks}
				onchange={(picks) => (held.choosing = { ...c, picks })}
				max={c.dev === 'harvest' ? (pub?.bank ?? ZERO) : RESOURCES.map(() => 1)}
				cap={held.choosingNeed}
				tone="in"
				label={c.dev === 'harvest' ? 'Resources to take' : 'Resource to corner'}
				busy={rs.busy}
				bare
			>
				{#snippet confirm()}
					<button class="btn-ghost h-11" onclick={() => (held.choosing = null)}>Cancel</button>
					<button
						class="btn-primary h-11"
						disabled={rs.busy || total(c.picks) !== held.choosingNeed}
						onclick={() => held.confirmChoosing()}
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
	{:else if trade.open && placement === 'side'}
		<div class="composer" in:fade={{ duration: 120 * motion }}>
			<div class="mb-2 flex items-center">
				<h3 class="flex-1 text-sm font-semibold">Trade</h3>
				<button class="btn-ghost btn-sm h-11" onclick={() => (trade.open = false)}> Close </button>
			</div>
			{@render tradeForm()}
		</div>
	{/if}
{/snippet}

{#snippet handBody(placement: 'bottom' | 'side')}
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
								aria-label="Discard {aGood(r)} ({held.discarding[r]} picked of {have[r]})"
								disabled={rs.busy || have[r] === 0}
								onclick={() => held.toggleDiscard(r)}
							>
								<Resource
									resource={r}
									size="md"
									count={have[r]}
									faint={have[r] === 0}
									change={changeOf(r)}
								/>
								{#if held.discarding[r]}<span class="drop">−{held.discarding[r]}</span>{/if}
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
								class:blocked={!held.playable(d)}
								data-tut={d.dev ? `dev:${d.dev}` : undefined}
								aria-label="{d.dev ? DEV_NAMES[d.dev] : 'Card'}: open card"
								disabled={!d.dev}
								onclick={() => tutOpenDev(d)}
							>
								<EmberCard
									art={paint.card(artRoot('emberholm', watch.art), d.dev ? DEV_ART[d.dev] : 'back')}
									name={d.dev ? DEV_NAMES[d.dev as Dev] : '?'}
									kind={d.dev === 'relic' ? 'Relic' : 'Development'}
									text={d.dev ? DEV_TEXT[d.dev as Dev] : ''}
									tone="var(--back-a)"
									dim={!held.playable(d) && d.dev !== 'relic'}
								/>
								{#if d.fresh}<span class="sr-only">(bought this turn)</span>{/if}
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet actionsBody(placement: 'bottom' | 'side')}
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
		floating={floatingIn(placement)}
	>
		{#snippet float()}{@render floatBody(placement)}{/snippet}
		{#snippet hand()}{@render handBody(placement)}{/snippet}
		{#snippet actions()}{@render actionsBody(placement)}{/snippet}
	</PlayerMat>
{/snippet}

<!-- your side of the table, left of the board: your panel and hand, what you can do, then the
	 painted coast filling whatever room is left -->
{#snippet mine()}
	<div class="my-rail flex h-full min-h-0 flex-col gap-2 overflow-y-auto pb-3">
		{#if pub && mats[me]}
			<div data-mat-seat={me} data-tut="seat:{me}">
				<SeatPanel
					{...panelOf(mats[me], undefined, piecePic(me))}
					you
					name={name(me)}
					portrait={paint.piece(artRoot('emberholm', watch.art), 'settlement', me)}
					portraitBg="var(--plate-sunk)"
					turn={myTurn}
				/>
			</div>
			<div class="plate p-2" data-tut="hand">{@render handBody('side')}</div>
		{/if}
		{#if floatingIn('side')}
			<div class="plate p-2">{@render floatBody('side')}</div>
		{/if}
		{@render actionsBody('side')}
		{#if isAsh && pub && priv}{@render cityAside()}{/if}
		<div
			class="coast min-h-24 flex-1"
			style:background-image="url({paint.rail(artRoot('emberholm', watch.art))})"
			aria-hidden="true"
		></div>
	</div>
{/snippet}

<GameShell
	title="Emberholm"
	expansions={expansionNames}
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[{ id: 'log', label: 'Log', icon: 'list' }]}
	tone="plate"
	theme={watch.theme}
	{panel}
	{reference}
	{crest}
	{rules}
	{side}
	mine={sideMode ? mine : undefined}
	mineClass={isAsh ? 'w-[22rem] 2xl:w-[24rem]' : 'w-[18rem] 2xl:w-[20rem]'}
	railClass={sideMode ? 'w-[16.5rem] 2xl:w-[18rem]' : 'w-[18rem] xl:w-[20rem]'}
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
							<li data-tut="seat:{s}">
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
									notes={trade.offersOf(s).length}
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
						map={mapOf(pub)}
						terrain={pub.terrain}
						tokens={pub.tokens}
						landings={pub.landings}
						robber={pub.robber}
						buildings={pub.buildings}
						roads={pub.roads}
						{ash}
						{tide}
						corners={moves.corners}
						sides={moves.sides}
						hexes={moves.hexes}
						picked={ashUi.spot ?? moves.openingCorner}
						cornerNote={(c) => (ash ? ashNote(ash, pub.buildings, name, c) : '')}
						hexLabel={picking?.hexLabel ??
							(isTide ? 'Move the robber or corsair to' : 'Move the robber to')}
						sideLabel={picking?.sideLabel ?? (isTide ? 'Route on' : 'Road on')}
						ghost={pending.last?.ghost ?? null}
						rolled={(phase === 'main' || phase === 'roll') && !tumbling ? lastRoll : null}
						paying={happen.paying}
						{fresh}
						oncorner={(c) => tutCorner(c)}
						onside={(x) => tutSide(x)}
						onhex={(h) => tutHex(h)}
						{name}
						sea={{ w: seaW, h: seaH, keep: keepOut }}
						class="absolute inset-0 h-full w-full"
					>
						{#snippet over(geo)}
							<YieldChips {geo} yields={happen.yields} />
							{#if happen.burning.length}
								<Burning {geo} burning={happen.burning} who={(s) => (s === me ? 'You' : name(s))} />
							{/if}
							{#if tide}<SeaLayer {geo} ghost={pending.last?.ghost ?? null} />{/if}
						{/snippet}
					</Board>
				{/if}
				<!-- after the board, so effects draw over it (under the overlays, which sit higher) -->
				<FxLayer player={fxPlayer} contained />
			</div>
		</div>

		{#if sideMode}
			<UnderBoard>{@render whatNow()}</UnderBoard>
		{:else}
			<!-- your side of the table: what happens now, what you hold, what you can do -->
			{@render myMat('bottom')}
		{/if}
	</div>

	{#if held.openDev?.dev}
		{@const d = held.openDev}
		{@const dev = held.openDev.dev}
		<ReadCard
			bind:open={
				() => held.viewingDev !== null, (v) => (held.viewingDev = v ? held.viewingDev : null)
			}
			name={DEV_NAMES[dev]}
			kind="Development card"
			text={DEV_TEXT[dev]}
			when={DEV_WHEN[dev]}
			img={paint.card(artRoot('emberholm', watch.art), DEV_ART[dev])}
			color="var(--back-a)"
			why={held.devWhy(d)}
			playable={dev !== 'relic'}
			busy={rs.busy}
			onplay={(
				(card) => () =>
					held.playById(card)
			)(d.card)}
		>
			{#snippet face()}
				<EmberCard
					art={paint.card(artRoot('emberholm', watch.art), DEV_ART[dev])}
					name={DEV_NAMES[dev]}
					kind={dev === 'relic' ? 'Relic' : 'Development'}
					text={DEV_TEXT[dev]}
					tone="var(--back-a)"
				/>
			{/snippet}
		</ReadCard>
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
			img={paint.card(artRoot('emberholm', watch.art), v.kind)}
			color="var(--ash-{t})"
			why={cardWhy({ pub, me, have, busy: rs.busy, myTurn, moves: ashUi.moves }, v.card, v.kind)}
			busy={rs.busy}
			onplay={(
				(card, kind) => () =>
					ashUi.play(card, kind)
			)(v.card, v.kind)}
		>
			{#snippet face()}
				<EmberCard
					art={paint.card(artRoot('emberholm', watch.art), v.kind)}
					name={PROGRESS_NAMES[v.kind]}
					kind={TRACK_NAMES[t]}
					text={PROGRESS_TEXT[v.kind]}
					tone="var(--ash-{t})"
				/>
			{/snippet}
		</ReadCard>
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
				notes={trade.offersOf(s).length}
			>
				{@render seatOffers(s)}
			</OpponentMat>
			{#if trade.canOffer(s)}
				<button
					class="btn-accent mt-3 h-11 w-full"
					onclick={() => {
						peek = null;
						trade.start(s);
					}}
				>
					<Icon name="swap" size={16} /> Offer {name(s)} a trade
				</button>
			{/if}
		</Sheet>
	{/if}

	<Sheet bind:open={() => trade.open && !wide.current, (v) => (trade.open = v)} title="Trade">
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

	{#if ending && !tutorial?.active}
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
	/* the painted coast under your column: pinned to its foot, its top fading into the table */
	.coast {
		border-radius: 1rem;
		background-size: cover;
		background-position: center 58%;
		mask-image: linear-gradient(to bottom, transparent, black 22%);
		opacity: 0.9;
	}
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
	/* a development card in your hand: full-bleed E3 painted card */
	.dev {
		display: block;
		width: 5.5rem;
		height: 8.25rem;
		padding: 0;
		border: 0;
		border-radius: 0.72rem;
		background: transparent;
		cursor: pointer;
		transition: transform 0.15s;
	}
	.dev:hover:not(:disabled) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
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
	/* Ashfleet's eight goods fit a 390px phone: each tile is its own 40px wide. */
	.tight .res-btn {
		min-width: 0;
		padding-inline: 0;
	}
</style>
