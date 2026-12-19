<!--
	A Quayside table for one seat: the year and your purse along the top, the town in the middle,
	and at the bottom the prompt bar with what you hold: the deeds to choose from, offers made to
	you and your tiles. The rail (a sheet on phones) holds everything else in one scroll: a row per
	player, the offers (and, on wide screens, the offer being made, which board taps add to), the
	table talk and the deals. Offers of yours that vanish are explained (accepted, turned down,
	lapsed) from this seat's view only.
-->
<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import { Trading, newDecliners, newTakers } from '#lib/games/trading.svelte.js';
	import { takeLapsed } from '#lib/engine/trade.js';
	import { MediaQuery } from 'svelte/reactivity';
	import Icon from '#lib/design/Icon.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import { compactLandscape, tableSideMat } from '#lib/design/table/placement.svelte.js';
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import { panelOf } from '#lib/design/table/panel.js';
	import type { Mat } from '#lib/design/table/mat.js';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import { IDENTITY, MAX_SCALE, type PanZoomState } from '#lib/design/table/pan-zoom.js';
	import type { View } from '../fit.js';
	import FxLayer from '#lib/fx/FxLayer.svelte';
	import { FxPlayer } from '#lib/fx/fx.svelte.js';
	import { useBed } from '#lib/audio/beds.svelte.js';
	import { LOT, matFor, SHOP } from './mat.js';
	import { ART, HAS_PORTRAIT } from './px.js';
	import { TOWN_PORTRAIT, TOWN_WIDE } from './town.js';
	import { yearTrack } from './track.js';
	import { fxForBeat, fxForDiff } from './fx.js';
	import type { Change } from '#lib/design/table/ChangePip.svelte';
	import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
	import { Pulses, Transient, watchChange } from '../changes.svelte.js';
	import MyBusinesses from './MyBusinesses.svelte';
	import TalkPanel from './TalkPanel.svelte';
	import Tray from './Tray.svelte';
	import {
		bundleText,
		cannotAccept,
		changedLots,
		offersLine,
		quarterOf,
		type Refused,
		tallies,
		validOffer,
		urgency
	} from './table.logic.js';
	import ActionBar, { type ActionItem } from '#lib/design/ActionBar.svelte';
	import { actionsFor } from './actions.js';
	import { tileCounts } from './tiles.js';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import { toast } from '#lib/design/toast.svelte.js';
	import Sheet from '#lib/design/Sheet.svelte';
	import {
		TRADES,
		marks,
		marksShort,
		pickTiles,
		YEARS,
		type Action,
		type LotState,
		type Offer as OfferT,
		type PrivateView,
		type PublicView
	} from '#lib/engine/quayside.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results, { type BreakdownRow } from '#lib/screens/Results.svelte';
	import Reference from './Reference.svelte';
	import { toggle } from '../staged.js';
	import { Staged } from '../staged.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { turn, wait, work, type Status } from '../watch.svelte.js';
	import Board from './Board.svelte';
	import Offer from './Offer.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import OfferForm, { draftAction, emptyBundle, type Draft } from './OfferForm.svelte';
	import OfferSheet from './OfferSheet.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import YearCard from './YearCard.svelte';
	import { newsBetween, COIN } from './news.js';
	import { News } from '../news.svelte.js';
	import Flights, { type FlightView } from '#lib/design/table/Flights.svelte';
	import { pointOf, seatPoint } from '#lib/design/table/flights.js';
	import { FLIGHT_MS, YearBeats } from './beats.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { throttle, voiceOf } from '#lib/audio/cue.js';
	import { useSounds } from '../sounds.svelte.js';
	import { beatCues, cuesFor, PACK } from './sounds.js';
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
	const pub = $derived(watch.pub);
	const priv = $derived(watch.priv);
	const legal = $derived(watch.legal);
	const me = $derived(watch.me);
	const seats = $derived([...Array(pub?.seats ?? rs.players.length).keys()]);
	const motion = $derived(watch.motion);
	const phase = $derived(pub?.phase ?? 'dealing');
	const settled = $derived(snap?.activity === 'playing' && !rs.busy);

	/** Offers this seat withdrew or declined itself: their vanishing needs no notice. */
	const settledByMe = new Set<number>();
	function send(action: Action) {
		if (action.type === 'decline' || action.type === 'withdraw' || action.type === 'choose')
			settledByMe.add(action.id);
		return watch.play(action);
	}

	// ---- reading the board --------------------------------------------------------------------

	const ownerText = (s: LotState) =>
		s.owner === null ? 'unowned' : s.owner === me ? 'yours' : `${name(s.owner)}'s`;
	function describe(lot: number) {
		const s = pub?.lots[lot] ?? { owner: null, shop: null };
		const plannedTrade = planned.get(lot);
		const shop =
			s.shop !== null
				? `${TRADES[s.shop].name} shop`
				: plannedTrade !== undefined
					? `${TRADES[plannedTrade].name} planned${canBuild ? ' (tap to take back)' : ', sealed'}`
					: 'empty';
		return `Lot ${lot + 1}, ${quarterOf(lot)}, ${ownerText(s)}, ${shop}`;
	}

	/** Lots that changed owner or got built since the last look: they pulse once. */
	const freshLots = new Transient<number[]>();
	const fresh = $derived(freshLots.value ?? []);
	watchChange(
		() => pub?.lots,
		(prev, lots) => {
			if (!prev || !lots) return;
			// in the order they land: by owner (seat order, as sealed builds open), then by lot
			const changed = changedLots(prev, lots);
			if (changed.length && changed.length < 30) freshLots.show(changed, 1900);
		}
	);

	/** Pixel effects over the town (`docs/fx.md`); `FxLayer` draws them in map coordinates. */
	const fx = new FxPlayer((seat) => (seat == null ? {} : voiceOf(seat, me, pub?.seats ?? 2)));
	$effect(() => () => fx.clear());
	let fxSeed = 1;

	/** A year's income, business by business on the map when a year ends (`beats.svelte.ts`). */
	const yearBeats = new YearBeats(undefined, (beat) => {
		sfx().playAll(throttle(beatCues(beat, me, pub?.seats ?? 4)));
		if (motion) fx.playAll(fxForBeat(beat), ++fxSeed);
	});
	// Harbour breeze & music under the table, dipping while year-end scoring plays.
	useBed('quayside', () => yearBeats.counting);
	$effect(() => {
		const p = pub;
		if (p) untrack(() => yearBeats.feed(p));
	});
	$effect(() => () => yearBeats.stop());
	/** If you keep updates: the same happenings, queued until you've read them. */
	const news = new News();
	let newsWas: PublicView | null = null;
	$effect(() => {
		const p = pub;
		if (!p) return;
		untrack(() => {
			// a game that went back (a rematch) starts the queue afresh
			if (newsWas && p.history.length < newsWas.history.length) {
				news.clear();
				newsWas = null;
			}
			if (prefs.keepNews) for (const n of newsBetween(newsWas, p, { who })) news.add(n);
			newsWas = p;
		});
	});
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	/** Coins, tiles and lots flying to a mat: from a lot on the board or from the giver's mat. */
	const flights = $derived<FlightView[]>(
		yearBeats.flights.map((f) => ({
			id: f.id,
			delay: f.delay,
			duration: FLIGHT_MS,
			color: `var(--seat-${f.color})`,
			icon: f.kind === 'coin' ? COIN : f.kind === 'lot' ? LOT.d : undefined,
			card: f.kind === 'tile',
			from: () =>
				'lot' in f.from ? pointOf(`[data-lot="${f.from.lot}"]`) : seatPoint(f.from.seat),
			to: () => seatPoint(f.to)
		}))
	);

	// ---- what changed on the mats: pills for the others, the count itself for you ----------------

	const CHANGE_HOLD = 4000;
	const STAT_IDS = ['lots', 'shops', 'tiles'];
	const gains = new Pulses<DeltaPulse>();
	const statChanges = new Pulses<Change>();
	const moneyChange = new Transient<Change>();
	let changeKey = 0;
	watchChange(
		() => (pub ? { tallies: seats.map((s) => tallies(pub, s)), money: pub.money[me] ?? 0 } : null),
		(prev, next) => {
			if (!prev || !next) return;
			if (prev.tallies.length !== next.tallies.length) return;
			next.tallies.forEach((now, seat) => {
				const diff = now.map((n, k) => n - prev.tallies[seat][k]);
				if (diff.every((d) => d === 0)) return;
				const key = ++changeKey;
				diff.forEach((d, k) => {
					if (d) {
						statChanges.show(seat * 8 + k, { n: d, key, delay: 0, hold: CHANGE_HOLD }, CHANGE_HOLD);
					}
				});
				// the others' pills; yours show on your own stats
				if (seat === me) return;
				const looks = [
					{ color: `var(--seat-${seat})`, icon: LOT.d, label: ['lot', 'lots'] },
					{ color: `var(--seat-${seat})`, icon: SHOP.d, label: ['shop', 'shops'] },
					{ color: 'var(--back-a)', card: true, label: ['tile', 'tiles'] }
				];
				const parts = diff.flatMap((d, k) =>
					d ? [{ n: d, ...looks[k], label: looks[k].label[Math.abs(d) === 1 ? 0 : 1] }] : []
				);
				gains.show(
					seat,
					{
						id: key,
						delta: parts.reduce((t, p) => t + p.n, 0),
						parts,
						delay: 0,
						hold: CHANGE_HOLD
					},
					CHANGE_HOLD
				);
			});
			const spent = next.money - prev.money;
			if (spent)
				moneyChange.show(
					{
						n: spent,
						text: marksShort(Math.abs(spent)),
						key: ++changeKey,
						delay: 0,
						hold: CHANGE_HOLD
					},
					CHANGE_HOLD
				);
		}
	);

	/**
	 * Wide screens: the others' mats beside the board, and the offer composed beside it too (in
	 * your mat when that is a column, else in the rail); smaller ones compose in a sheet.
	 */
	const wide = new MediaQuery('(min-width: 1024px)');
	/** Tap a seat's panel (including your own) to highlight its lots & businesses on the board. */
	let shown = $state<number | null>(null);

	// ---- deeds (sealed choice) ------------------------------------------------------------------

	const canKeep = $derived(legal.some((a) => a.type === 'keep'));
	/** The deeds to keep, planned before the sealed choice is sent. */
	const keeping = new Staged<number>(() => pub?.keep ?? 0);
	const dealt = $derived(priv?.deeds ?? []);
	$effect(() => {
		if (!canKeep) keeping.clear();
	});
	function toggleDeed(card: number) {
		keeping.toggle(card);
	}
	function keep() {
		if (pub && keeping.size === pub.keep) void send({ type: 'keep', deeds: [...keeping.items] });
	}

	// ---- trading --------------------------------------------------------------------------------

	let draft = $state<Draft>({ to: null, give: emptyBundle(), take: emptyBundle() });
	let offering = $state(false);
	const amDone = $derived(pub?.done[me] ?? false);
	const book = new Trading<OfferT>(() => ({ offers: pub?.offers ?? [], me }), name);
	/** Your tiles that meet what an offer to anyone asks (null: you lack one). */
	const tilesFor = (o: OfferT) => pickTiles(pub?.tiles[me] ?? [], o.take.trades);
	const cannot = (o: OfferT) => cannotAccept(pub, me, o, o.to === null ? tilesFor(o) : []);
	function accept(o: OfferT) {
		if (o.to !== null) return send({ type: 'accept', id: o.id, tiles: [] });
		const tiles = tilesFor(o);
		if (tiles) void send({ type: 'accept', id: o.id, tiles });
	}
	const offersNote = $derived(offersLine(book));

	const valid = (o: OfferT) => validOffer(pub, o);

	/** The offer a counter-offer answers: declined once the counter is sent, not before. */
	let countering: number | null = null;
	function openOffer(d: Partial<Draft> = {}) {
		draft = { to: null, give: emptyBundle(), take: emptyBundle(), ...d };
		countering = null;
		offering = true;
	}
	function counter(o: OfferT) {
		if (o.to === null) {
			// To anyone: answer its sender directly with the tiles it asked for, if you have them.
			const give = { ...emptyBundle(), money: o.take.money, tiles: tilesFor(o) ?? [] };
			openOffer({ to: o.from, give, take: { ...o.give } });
			countering = o.id;
			return;
		}
		openOffer({ to: o.from, give: { ...o.take }, take: { ...o.give } });
		countering = o.id;
	}
	async function sendOffer(d: Draft) {
		offering = false;
		const answering = countering;
		countering = null;
		if (answering !== null && pub?.offers.some((o) => o.id === answering))
			await send({ type: 'decline', id: answering });
		await send(draftAction(d));
	}

	/** Your mat as a column left of the board (landscape tablets/desktops and phone landscape). */
	const sideMode = $derived(tableSideMat.current);
	/** Side-column mode without a right rail (`< 1024px` wide): opponents move into the left column. */
	const noRailSide = $derived(sideMode && !wide.current);
	/** Short landscape (`≤ 540px` tall): prompt moves into the left column so the board keeps full height. */
	const shortSide = $derived(compactLandscape.current && !wide.current);
	/** Portrait phone / narrow portrait window: switch to the 2×3 vertical city when built. */
	const portraitTown = $derived(!sideMode && !wide.current && HAS_PORTRAIT);
	const activeTown = $derived(portraitTown ? TOWN_PORTRAIT : TOWN_WIDE);
	const panBounds = $derived({ x0: 0, y0: 0, x1: activeTown.width, y1: activeTown.height });
	function initialCamera(base: View): PanZoomState {
		if (!portraitTown) return IDENTITY;
		const coreW = TOWN_PORTRAIT.core.x1 - TOWN_PORTRAIT.core.x0;
		const scale = Math.max(1, Math.min(MAX_SCALE, base.w / coreW));
		return { scale, tx: 0, ty: 0 };
	}

	const composing = $derived(offering && wide.current && phase === 'trading' && !rs.busy);
	$effect(() => {
		if (phase !== 'trading') offering = false;
	});
	/** A lot tapped while composing: yours goes in what you give, theirs in what you want. */
	function addLot(lot: number) {
		const owner = pub?.lots[lot].owner ?? null;
		if (owner === null) return;
		if (owner === me) {
			draft = { ...draft, give: { ...draft.give, lots: toggle(draft.give.lots, lot) } };
		} else if (owner === draft.to) {
			draft = { ...draft, take: { ...draft.take, lots: toggle(draft.take.lots, lot) } };
		} else {
			draft = { to: owner, give: draft.give, take: { ...emptyBundle(), lots: [lot] } };
		}
	}

	// ---- what became of offers (this seat's view; the game keeps no record of declines) --------

	/** Your offers turned down this year, newest first. */
	let turnedDown = $state<Refused[]>([]);
	let lastOffers: OfferT[] | null = null;
	let lastDeals = 0;
	$effect(() => {
		const offers = pub?.offers;
		const deals = pub?.deals ?? [];
		const year = pub?.year ?? 0;
		const trading = phase === 'trading';
		untrack(() => {
			turnedDown = turnedDown.filter((t) => t.year === year);
			if (!offers) return;
			if (lastOffers && trading) {
				const dealt = new Set(deals.slice(lastDeals).map((d) => d.offer.id));
				for (const o of lastOffers) {
					if (offers.some((x) => x.id === o.id) || settledByMe.has(o.id)) continue;
					if (o.from === me) {
						const deal = deals.find((d) => d.offer.id === o.id);
						if (takeLapsed(o.id)) toast('Your offer expired: nobody answered in time', 'info');
						else if (deal) toast(`${name(deal.offer.to ?? 0)} accepted your offer`, 'good');
						else if (!valid(o) || o.to === null)
							toast(
								`Your offer to ${o.to === null ? 'anyone' : name(o.to)} lapsed: it can't be met any more`,
								'info'
							);
						else {
							toast(`${name(o.to)} turned down your offer`, 'warn', 4500);
							turnedDown = [{ offer: o, year }, ...turnedDown];
						}
					} else if (o.to === me && !dealt.has(o.id) && valid(o)) {
						toast(`${name(o.from)} withdrew their offer`, 'info');
					}
				}
			}
			if (lastOffers && trading) {
				for (const s of newTakers(lastOffers, offers, me))
					toast(`${name(s)} would take your offer`, 'good');
				for (const s of newDecliners(lastOffers, offers, me))
					toast(`${name(s)} declined your offer`, 'warn', 4000);
			}
			lastOffers = offers;
			lastDeals = deals.length;
		});
	});
	function offerAgain(o: OfferT) {
		turnedDown = turnedDown.filter((t) => t.offer.id !== o.id);
		openOffer({ to: o.to, give: { ...o.give }, take: { ...o.take } });
	}

	function say(text: string) {
		void send({ type: 'say', text });
	}

	// ---- building -------------------------------------------------------------------------------

	// Building is a sealed choice (R6.1): shops are planned here, undone freely, and sent as one
	// action on Done. Nobody sees a plan until everyone has sent theirs.
	const canBuild = $derived(phase === 'building' && legal.some((a) => a.type === 'build'));

	/**
	 * Sounds: the pack loads and the chime plays when the table needs you (`useSounds`); Quayside's
	 * view has no event list, so what else you hear comes from what changed (`cuesFor`). The first
	 * view only sets where "new" starts, so a reload is silent. The income sounds with its beat.
	 */
	const needsMe = $derived(phase === 'keeping' ? canKeep : phase === 'building' ? canBuild : false);
	useSounds<never>({ packs: [PACK], myTurn: () => needsMe, view: () => null, map: () => [] });
	watchChange(
		(): PublicView | null => pub ?? null,
		(prev, now) => {
			if (!now) return;
			sfx().playAll(throttle(cuesFor(prev, now, me)));
			if (motion) {
				const calls = fxForDiff(prev, now);
				if (calls.length) fx.playAll(calls, ++fxSeed);
			}
		}
	);
	const plan = new Staged<{ lot: number; trade: number }>(Infinity, (a, b) => a.lot === b.lot);
	let tradePick = $state<number | null>(null);
	let lotPick = $state<number | null>(null);
	const myEmpty = $derived(
		(pub?.lots ?? []).flatMap((l, i) => (l.owner === me && l.shop === null ? [i] : []))
	);
	const planned = $derived(new Map(plan.items.map((p) => [p.lot, p.trade])));
	$effect(() => {
		if (!canBuild) {
			tradePick = null;
			lotPick = null;
		}
	});
	// A sent plan stays on the board (and out of the tray) until the shops are revealed.
	$effect(() => {
		if (phase !== 'building') plan.clear();
	});
	/** Tiles of `trade` in hand that the plan hasn't used yet. */
	function spare(trade: number) {
		const held = (pub?.tiles[me] ?? []).filter((t) => t.trade === trade).length;
		return held - plan.items.filter((p) => p.trade === trade).length;
	}
	function stage(lot: number, trade: number) {
		tradePick = spare(trade) > 1 ? trade : null;
		lotPick = null;
		if (spare(trade) > 0) plan.add({ lot, trade });
	}
	function pickTrade(trade: number) {
		if (!canBuild || rs.busy || spare(trade) < 1) return;
		if (lotPick !== null) return stage(lotPick, trade);
		tradePick = tradePick === trade ? null : trade;
	}
	function undoBuild() {
		if (tradePick !== null || lotPick !== null) {
			tradePick = null;
			lotPick = null;
		} else plan.undo();
	}
	function sendBuild() {
		if (!pub) return;
		const used = new Set<number>();
		const shops = plan.items.flatMap(({ lot, trade }) => {
			const t = pub.tiles[me]?.find((x) => x.trade === trade && !used.has(x.card));
			if (!t) return [];
			used.add(t.card);
			return [{ lot, tile: t.card }];
		});
		tradePick = null;
		lotPick = null;
		void send({ type: 'build', shops });
	}

	/** Your tiles, all of them all the time: a planned one stays in the tray (`tiles.ts`). */
	const myTiles = $derived(tileCounts(pub?.tiles[me] ?? [], plan.items));
	/** The tray's width: when the tiles with names don't fit it, they show the tile alone. */
	let trayWidth = $state(0);
	/** A named tile card and its gap, in px. */
	const TILE_SLOT = 92;
	const tilesCrowded = $derived(trayWidth > 0 && myTiles.length * TILE_SLOT > trayWidth);

	// ---- the board's taps ----------------------------------------------------------------------

	const dealtLots = $derived(dealt.flatMap((d) => (d.lot !== null ? [d.lot] : [])));
	function tappable(lot: number): boolean {
		if (!pub || rs.busy) return false;
		if (phase === 'keeping') return canKeep && dealtLots.includes(lot);
		if (phase === 'trading') return pub.lots[lot].owner !== null;
		if (phase === 'building') return canBuild && myEmpty.includes(lot);
		return false;
	}
	function onlot(lot: number) {
		if (!pub) return;
		if (phase === 'keeping') {
			const d = dealt.find((x) => x.lot === lot);
			if (d) toggleDeed(d.card);
		} else if (phase === 'trading' && composing) {
			addLot(lot);
		} else if (phase === 'trading') {
			const owner = pub.lots[lot].owner;
			if (owner === me) openOffer({ give: { ...emptyBundle(), lots: [lot] } });
			else if (owner !== null) openOffer({ to: owner, take: { ...emptyBundle(), lots: [lot] } });
		} else if (phase === 'building') {
			if (planned.has(lot)) {
				plan.remove({ lot, trade: 0 });
				lotPick = null;
			} else if (tradePick !== null) stage(lot, tradePick);
			else lotPick = lotPick === lot ? null : lot;
		}
	}
	const marked = $derived(
		phase === 'keeping' && canKeep
			? dealtLots
			: phase === 'building' && canBuild && tradePick !== null
				? myEmpty.filter((l) => !planned.has(l))
				: []
	);
	const picked = $derived(
		phase === 'keeping'
			? dealt.filter((d) => keeping.has(d.card) && d.lot !== null).map((d) => d.lot as number)
			: composing
				? [...draft.give.lots, ...draft.take.lots]
				: lotPick !== null
					? [lotPick]
					: []
	);

	// ---- what now -------------------------------------------------------------------------------

	const waitNames = $derived(watch.waiting.map(name));
	const status = $derived.by((): Status => {
		if (yearBeats.now) {
			const b = yearBeats.now.beat;
			const whoOwn = b.owner === me ? 'Your' : `${name(b.owner)}’s`;
			if (b.kind === 'business') {
				return wait(
					`Year ${b.year + 1}: ${whoOwn} ${TRADES[b.trade].name} +${marksShort(b.income)}`
				);
			}
			const label = b.items.length === 1 ? 'single shop' : `${b.items.length} single shops`;
			return wait(`Year ${b.year + 1}: ${whoOwn} ${label} +${marksShort(b.total)}`);
		}
		if (yearBeats.counting) return wait('Counting the year’s income');
		const shared = watch.activityStatus(!!pub, {
			shuffling: phase === 'dealing' ? 'Shuffling the deeds' : 'Shuffling',
			revealing:
				phase === 'dealing'
					? 'Dealing deeds'
					: phase === 'drawing'
						? 'Drawing shop tiles'
						: 'Showing the kept deeds',
			drawing: 'Drawing'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		/** Short enough for a phone's headline: the prompt names them with chips. */
		const others = waitNames.length === 1 ? waitNames[0] : `${waitNames.length} players`;
		if (phase === 'keeping') {
			if (canKeep) return turn(`Keep ${pub.keep} of your ${pub.deal} deeds`);
			if (!pub.kept[me] && waitNames.length) return wait(`Sealed. Waiting for ${others}`);
			return work('Opening everyone’s choices');
		}
		if (phase === 'trading') {
			if (composing) return turn('Add lots to your offer');
			if (amDone) return wait(waitNames.length ? `${others} still trading` : 'Trading is over');
			if (book.pickLine) return turn(book.pickLine);
			return turn(book.toMe.length ? 'Answer, then Done' : 'Trade, then say Done');
		}
		if (phase === 'building') {
			if (canBuild) {
				if (tradePick !== null) return turn(`Lot for the ${TRADES[tradePick].name}`);
				if (lotPick !== null) return turn(`Pick a tile for lot ${lotPick + 1}`);
				if (plan.size) return turn(`${plan.size} ${plan.size === 1 ? 'shop' : 'shops'} planned`);
				return turn('Plan your shops');
			}
			if (!pub.done[me] && waitNames.length) return wait(`Sealed. Waiting for ${others}`);
			if (!pub.done[me]) return work('Opening everyone’s plans');
			return wait(waitNames.length ? `${others} still building` : 'Paying income');
		}
		return work('…');
	});

	// ---- how to do it ---------------------------------------------------------------------------

	const hint = $derived.by((): string => {
		if (yearBeats.now) {
			const b = yearBeats.now.beat;
			if (b.kind === 'business') {
				return `${b.lots.length}/${b.full} shops${b.lots.length >= b.full ? ' — complete business' : ''}.`;
			}
			return `Each single shop pays ${marksShort(10_000)}.`;
		}
		if (yearBeats.counting) return 'Each business pays out on the map.';
		if (!pub || rs.busy) return '';
		if (phase === 'keeping')
			return canKeep
				? 'Tap deeds or their lots. The rest go back to the deck.'
				: 'Everyone chooses in secret; the choices open together.';
		if (phase === 'trading') {
			if (composing) return 'Tap your lots to give them, or others’ lots to ask for them.';
			if (amDone) return 'Others can still offer you trades until everyone is done.';
			return book.toMe.length
				? 'Answer it, or tap a player or lot to offer your own. Then Done.'
				: 'Tap a player or a lot to make an offer. Say Done when you’ve finished.';
		}
		if (phase === 'building') {
			if (!canBuild) return 'Everyone’s shops appear at once.';
			if (tradePick !== null) return 'Tap one of your glowing empty lots.';
			if (lotPick !== null) return 'Tap a tile below to build it there.';
			return 'Pick a tile, then an empty lot of yours. Plans stay secret.';
		}
		return '';
	});
	const phases = $derived(pub ? yearTrack(phase, yearBeats.counting) : []);

	/** The turn's three moves, shown all game (`actions.ts` says what each reads; this adds the tap). */
	const actionItems = $derived.by((): ActionItem[] => {
		if (!pub) return [];
		const tap = { keep, trade: () => openOffer(), build: sendBuild };
		return actionsFor({
			phase,
			canKeep,
			keeping: keeping.size,
			keep: pub.keep,
			canBuild,
			planned: plan.size,
			picking: tradePick !== null || lotPick !== null,
			offering,
			amDone
		}).map((a) => ({ ...a, onclick: tap[a.id] }));
	});

	// ---- the players' mats ----------------------------------------------------------------------

	const mats = $derived(
		pub
			? seats.map((s) => {
					const m = matFor(pub, s, me);
					return {
						...m,
						change: s === me ? moneyChange.value : null,
						stats: m.stats.map((st) => ({
							...st,
							change: statChanges.get(s * 8 + STAT_IDS.indexOf(st.id))
						}))
					};
				})
			: []
	);
	/** The others, clockwise from you. */
	const others = $derived(pub ? [...seats.slice(me + 1), ...seats.slice(0, me)] : []);
	let peek = $state<number | null>(null);
	const offersOf = (s: number) =>
		book.ordered.filter((o) => o.from === s || (o.from === me && o.to === s));
	const openOffers = $derived(book.ordered.filter((o) => o.from === me && o.to === null));
	function seatStatus(s: number): string | null {
		if (!pub) return null;
		if (phase === 'keeping') return pub.kept[s] ? 'Chosen' : 'Choosing';
		if (phase === 'trading' || phase === 'building') return pub.done[s] ? 'Done' : null;
		return null;
	}
	/** Ring a seat only when the table waits on it alone (not everyone choosing in secret). */
	const waitingOnlyOn = (s: number) =>
		phase !== 'trading' && watch.waiting.length === 1 && watch.waiting[0] === s;
	const canOffer = (s: number) => phase === 'trading' && s !== me && !rs.busy;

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
	const breakdown = $derived<BreakdownRow[]>(
		(pub?.history ?? []).map((paid, y) => ({ label: String(y + 1), points: paid }))
	);

	const hasBusinesses = $derived((pub?.businesses ?? []).some((b) => b.owner === me));
	const myIncome = $derived(pub?.income[me] ?? 0);
	/** Shops of each trade on the board. */
	const built = $derived(
		TRADES.map((t) => (pub?.lots ?? []).filter((l) => l.shop === t.id).length)
	);

	$effect(() => {
		if (!tutorial?.active) return;
		const keptLots = dealt
			.filter((d) => keeping.has(d.card) && d.lot !== null)
			.map((d) => d.lot as number);
		const tradeOfCard = (c: number) => pub?.tileTrades.find(([id]) => id === c)?.[1] ?? -1;
		const offerGiveTrades = draft.give.tiles.map(tradeOfCard).filter((t) => t >= 0);
		const offerTakeTrades = draft.take.tiles.map(tradeOfCard).filter((t) => t >= 0);
		const snapDraft = {
			keptLots,
			offering,
			offerTo: draft.to,
			offerGiveLots: [...draft.give.lots],
			offerGiveTrades,
			offerGiveMoney: draft.give.money,
			offerTakeLots: [...draft.take.lots],
			offerTakeTrades,
			tradePick,
			planned: plan.items.map((p) => ({ lot: p.lot, trade: p.trade })),
			counting: yearBeats.counting
		};
		untrack(() => tutorial.reportDraft(snapDraft));
	});
</script>

{#snippet offerCard(o: OfferT)}
	<Offer
		offer={o}
		pub={pub!}
		{me}
		{who}
		busy={rs.busy}
		valid={valid(o)}
		cannot={cannot(o)}
		onaccept={() => accept(o)}
		ondecline={() => send({ type: 'decline', id: o.id })}
		oncounter={() => counter(o)}
		onwithdraw={() => send({ type: 'withdraw', id: o.id })}
		onchoose={(seat) => send({ type: 'choose', id: o.id, seat })}
		onbackout={() => send({ type: 'decline', id: o.id })}
	/>
{/snippet}

{#snippet tilesOf(s: number)}
	{#if pub?.tiles[s]?.length}
		<span class="flex flex-wrap gap-1" aria-label="{who(s)}'s tiles">
			{#each pub.tiles[s] as t (t.card)}
				{#if t.trade !== null}<TradeTile trade={t.trade} size="sm" />{/if}
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet seatOffers(s: number)}
	{#each offersOf(s) as o (o.id)}{@render offerCard(o)}{/each}
{/snippet}

<!-- the other players' side of the table, beside the board on wide screens -->
{#snippet side()}
	{#if pub}
		{#if composing && !sideMode}
			<div class="composer" in:fade={{ duration: 120 * motion }}>
				<OfferForm
					bind:draft
					{pub}
					{me}
					{name}
					onsend={sendOffer}
					oncancel={() => (offering = false)}
				/>
			</div>
		{/if}
		{#each others as s (s)}
			{@const statusNote = seatStatus(s)}
			<div data-mat-seat={s} data-tut={s === others[0] ? 'opp-panel' : undefined}>
				<SeatPanel
					compact
					{...panelOf(mats[s])}
					name={name(s)}
					portrait={ART.href('stake', s)}
					bot={isBot(s)}
					online={isBot(s) || online(s)}
					turn={waitingOnlyOn(s)}
					last={statusNote}
					onshow={() => (shown = shown === s ? null : s)}
					showing={shown === s}
				>
					<div class="relative z-[2] flex flex-col gap-2">
						{@render tilesOf(s)}
						{@render seatOffers(s)}
						{#if canOffer(s)}
							<button
								class="btn-ghost h-9 w-full justify-center text-xs"
								data-tut="offer-to:{s}"
								onclick={() => openOffer({ to: s })}
							>
								<Icon name="swap" size={14} /> Offer to {name(s)}
							</button>
						{/if}
					</div>
				</SeatPanel>
			</div>
		{/each}
		{#each openOffers as o (o.id)}{@render offerCard(o)}{/each}
		{#if phase === 'trading' && !composing}
			<button class="btn-accent h-11" disabled={rs.busy} onclick={() => openOffer()}>
				<Icon name="swap" size={16} /> Make an offer
			</button>
		{/if}
	{/if}
{/snippet}

{#snippet panel(_id: string)}
	<TalkPanel
		{pub}
		{me}
		{seats}
		{phase}
		wide={wide.current}
		busy={rs.busy}
		{motion}
		{watch}
		{book}
		{turnedDown}
		{deals}
		{who}
		{offerCard}
		onoffer={offerAgain}
		onsay={say}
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

{#snippet promptAction()}
	{#if yearBeats.counting}
		<PromptAction
			label={ending ? 'Show results' : 'Skip'}
			tut="skip-beats"
			onclick={() => yearBeats.skip()}
		/>
	{:else if phase === 'keeping' && canKeep}
		<StagedActions
			label={`Keep ${keeping.size}/${pub?.keep}`}
			disabled={keeping.size !== pub?.keep || rs.busy}
			onconfirm={keep}
			onundo={keeping.size ? () => keeping.undo() : null}
		/>
	{:else if phase === 'building' && canBuild}
		<StagedActions
			label={plan.size ? 'Done' : 'Build nothing'}
			disabled={rs.busy}
			onconfirm={sendBuild}
			onundo={plan.size || tradePick !== null || lotPick !== null ? undoBuild : null}
		/>
	{:else if phase === 'trading' && !amDone && !composing}
		<PromptAction
			label="Done"
			tut="trading-done"
			disabled={rs.busy}
			onclick={() => send({ type: 'done' })}
		/>
	{/if}
{/snippet}

<!-- what happens now: in your mat, or floating over the harbour water when your mat is a column -->
{#snippet whatNow()}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!yearBeats.counting && status.tone === 'wait' ? watch.waiting : []}
		{phases}
		urgency={yearBeats.counting
			? undefined
			: urgency({
					tone: status.tone,
					phase,
					offerWaiting: !composing && (book.toMe.length > 0 || book.toPick.length > 0),
					lastOne: watch.waiting.length === 1 && watch.waiting[0] === me,
					busy: rs.busy
				})}
		action={yearBeats.counting || settled || rs.busy ? promptAction : undefined}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet myHead(m: Mat)}
	<div data-mat-seat={me} data-tut="me-panel">
		<SeatPanel
			{...panelOf(m)}
			name="You"
			you
			portrait={ART.href('stake', me)}
			turn={needsMe}
			last={seatStatus(me)}
			onshow={() => (shown = shown === me ? null : me)}
			showing={shown === me}
		/>
	</div>
{/snippet}

{#snippet myLocate()}
	<button
		class="locate-btn"
		class:on={shown === me}
		style="--colour: var(--seat-{me % 8})"
		aria-pressed={shown === me}
		aria-label={shown === me ? 'Stop highlighting your lots' : 'Highlight your lots on the board'}
		onclick={() => (shown = shown === me ? null : me)}
	>
		<img src={ART.href('stake', me)} alt="" class="h-4 w-4" />
		<span>{shown === me ? 'Showing' : 'My lots'}</span>
	</button>
{/snippet}

<!-- your side of the table: what happens now, and what you hold -->
{#snippet myMat(placement: 'bottom' | 'side')}
	{@const side = placement === 'side'}
	<PlayerMat
		{placement}
		floatIn="mat"
		prompt={!side || shortSide ? whatNow : undefined}
		head={side ? myHead : undefined}
		extra={!side ? myLocate : undefined}
		mat={mats[me] ?? null}
		name={name(me)}
		avatar={avatar(me)}
		aside={hasBusinesses || noRailSide ? businesses : undefined}
		floating={side
			? composing
			: !!pub &&
				phase === 'trading' &&
				!wide.current &&
				(book.toMe.length > 0 || book.toPick.length > 0)}
	>
		{#snippet float()}
			{#if side}
				<div class="composer plate" in:fade={{ duration: 120 * motion }}>
					<OfferForm
						bind:draft
						pub={pub!}
						{me}
						{name}
						onsend={sendOffer}
						oncancel={() => (offering = false)}
					/>
				</div>
			{:else if pub}
				{#each (book.toMe.length ? book.toMe : book.toPick).slice(0, 1) as o (o.id)}
					<div class="w-full" in:fly={{ y: 12, duration: 200 * motion }}>
						<Offer
							offer={o}
							{pub}
							{me}
							{who}
							busy={rs.busy}
							valid={valid(o)}
							cannot={cannot(o)}
							onaccept={() => accept(o)}
							ondecline={() => send({ type: 'decline', id: o.id })}
							oncounter={() => counter(o)}
							onwithdraw={() => send({ type: 'withdraw', id: o.id })}
							onchoose={(seat) => send({ type: 'choose', id: o.id, seat })}
							onbackout={() => send({ type: 'decline', id: o.id })}
							compact
						/>
					</div>
				{/each}
				{#if book.toMe.length > 1 || book.mine.length}
					<p class="text-xs text-ink-soft">{offersNote}</p>
				{/if}
			{/if}
		{/snippet}
		{#snippet hand()}
			<Tray
				{side}
				bind:width={trayWidth}
				showDeeds={phase === 'keeping' && dealt.length > 0 && canKeep}
				showTiles={!!pub && phase !== 'dealing' && phase !== 'finished'}
				{dealt}
				isKept={(card) => keeping.has(card)}
				tiles={myTiles}
				crowded={tilesCrowded}
				{tradePick}
				{canBuild}
				busy={rs.busy}
				{quarterOf}
				ontoggleDeed={toggleDeed}
				onpickTrade={pickTrade}
			/>
		{/snippet}
		{#snippet actions()}
			{#if pub && phase !== 'finished'}
				<ActionBar items={actionItems} label="What you can do" grid={side} />
			{/if}
		{/snippet}
	</PlayerMat>
{/snippet}

{#snippet mine()}
	{@render myMat('side')}
{/snippet}

{#snippet businesses()}
	<div class="flex flex-col gap-2">
		{#if hasBusinesses}
			<section class="biz-card plate" data-tut="my-businesses">
				<h3 class="biz-head">Your businesses</h3>
				<MyBusinesses {pub} {me} />
			</section>
		{/if}
		{#if noRailSide && pub}
			<section class="biz-card plate">
				<h3 class="biz-head">Other players</h3>
				<ul class="flex flex-col gap-1.5" aria-label="The other players">
					{#each others as s (s)}
						<li data-mat-seat={s}>
							<OpponentMat
								variant="mini"
								mat={mats[s]}
								pulse={gains.get(s)}
								name={name(s)}
								avatar={avatar(s)}
								bot={isBot(s)}
								online={isBot(s) || online(s)}
								over={phase === 'finished'}
								status={seatStatus(s)}
								notes={offersOf(s).length}
								onclick={() => (peek = s)}
							/>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
{/snippet}

{#snippet yearStrip()}
	<YearCard year={pub?.year ?? 0} years={pub?.years ?? YEARS} />
{/snippet}

{#snippet townBoard(room: StageRoom, transformView?: (base: View) => View)}
	{#if pub}
		<Board
			{seatSkin}
			lots={pub.lots}
			businesses={pub.businesses}
			{marked}
			{picked}
			{planned}
			{fresh}
			{tappable}
			{onlot}
			{describe}
			highlightSeat={shown}
			beat={yearBeats.now}
			sea={room}
			portrait={portraitTown}
			{transformView}
			class="h-full w-full"
		/>
	{/if}
{/snippet}

<GameShell
	tone="plate"
	title="Quayside"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[{ id: 'table', label: 'Talk & log', icon: 'list' }]}
	{panel}
	{reference}
	{crest}
	{rules}
	{side}
	mine={sideMode ? mine : undefined}
	mineClass={noRailSide ? 'w-[clamp(14rem,34vw,18rem)]' : 'w-[clamp(15.5rem,21vw,21rem)]'}
	railClass={sideMode ? 'w-[clamp(15.5rem,21vw,22rem)]' : 'w-80 xl:w-96'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="qs-stage flex min-h-0 flex-1 flex-col">
		<Flights {flights} />
		<!-- on phones (portrait) the other players' side of the table, as a strip -->
		{#if !wide.current && !noRailSide && pub}
			<ul class="strip swipe flex gap-2 px-2 pt-2 pb-1" aria-label="The other players">
				{#each others as s (s)}
					<li data-mat-seat={s}>
						<OpponentMat
							variant="mini"
							mat={mats[s]}
							pulse={gains.get(s)}
							name={name(s)}
							avatar={avatar(s)}
							bot={isBot(s)}
							online={isBot(s) || online(s)}
							over={phase === 'finished'}
							status={seatStatus(s)}
							notes={offersOf(s).length}
							onclick={() => (peek = s)}
						/>
					</li>
				{/each}
			</ul>
		{/if}

		<!-- the painted canal town, filling the stage clear of the top year pill & bottom TurnBar -->
		<Stage {news} status={yearStrip} prompt={sideMode && !shortSide ? whatNow : undefined}>
			{#snippet children(room: StageRoom)}
				<PanZoom
					{room}
					of="the town"
					bounds={panBounds}
					initial={initialCamera}
					resetKey={portraitTown}
					children={townBoard}
				/>
			{/snippet}
		</Stage>

		<!-- your side of the table, below the board (beside it on wide landscape windows) -->
		{#if !sideMode}{@render myMat('bottom')}{/if}
	</div>

	{#if pub && peek !== null}
		{@const s = peek}
		<Sheet bind:open={() => peek !== null, (v) => (peek = v ? peek : null)} title={name(s)}>
			<OpponentMat
				mat={mats[s]}
				pulse={gains.get(s)}
				name={name(s)}
				avatar={avatar(s)}
				bot={isBot(s)}
				online={isBot(s) || online(s)}
				over={phase === 'finished'}
				status={seatStatus(s)}
				notes={offersOf(s).length}
			>
				{#snippet contents()}{@render tilesOf(s)}{/snippet}
				{@render seatOffers(s)}
			</OpponentMat>
			<div class="mt-3 flex gap-2">
				<button
					class="btn-ghost h-11 flex-1 justify-center"
					onclick={() => {
						shown = shown === s ? null : s;
						peek = null;
					}}
				>
					{shown === s ? 'Clear highlight' : 'Show on map'}
				</button>
				{#if canOffer(s)}
					<button
						class="btn-accent h-11 flex-1 justify-center"
						onclick={() => {
							peek = null;
							openOffer({ to: s });
						}}
					>
						<Icon name="swap" size={16} /> Offer
					</button>
				{/if}
			</div>
		</Sheet>
	{/if}

	{#if pub}
		<OfferSheet
			bind:open={() => offering && !wide.current, (v) => (offering = v)}
			bind:draft
			{pub}
			{me}
			{name}
			onsend={sendOffer}
		/>
	{/if}

	{#if ending && !yearBeats.counting && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			{breakdown}
			rule="Most money wins; then most shops"
			format={marks}
			rowLabel="Year"
			{home}
			{again}
		/>
	{/if}
	<FxLayer player={fx} />
</GameShell>

<style>
	/* the whole stage is town: the board draws it, and this carries its streets round the rest */
	.qs-stage {
		--table: var(--qs-street);
		--table-2: var(--qs-street);
		--on-table: var(--qs-street-ink);
		--on-table-soft: var(--qs-street-ink);
		background: var(--qs-street);
		color: var(--ink);
	}
	.swipe {
		overflow-x: auto;
		overflow-y: hidden;
		scrollbar-width: none;
	}
	.swipe::-webkit-scrollbar {
		display: none;
	}
	.composer {
		padding: 0.75rem;
		border-color: var(--on-plate-hot);
	}
	.biz-card {
		padding: 0.65rem 0.75rem;
	}
	.biz-head {
		margin-bottom: 0.45rem;
		font-family: var(--font-display);
		font-size: 0.85rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--on-plate-soft);
	}
	.locate-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border-radius: 999px;
		border: 1.5px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0.2rem 0.55rem;
		font-size: 0.72rem;
		font-weight: 650;
		color: var(--ink);
		cursor: pointer;
	}
	.locate-btn.on {
		border-color: var(--colour);
		box-shadow: 0 0 0 1.5px var(--colour);
	}
</style>
