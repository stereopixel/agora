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
	import Prompt, { type PromptStep } from '#lib/design/Prompt.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import { sideMat } from '#lib/design/table/placement.svelte.js';
	import OpponentMat from '#lib/design/table/OpponentMat.svelte';
	import { LOT, matFor, SHOP } from './mat.js';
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
	import SeatChip from '#lib/design/SeatChip.svelte';
	import ActionBar, { type ActionItem } from '#lib/design/ActionBar.svelte';
	import { actionsFor } from './actions.js';
	import { tileCounts } from './tiles.js';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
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
	import PlayersPanel from '../PlayersPanel.svelte';
	import Reference from './Reference.svelte';
	import { toggle } from '../staged.js';
	import { Staged } from '../staged.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { turn, wait, work, type Status } from '../watch.svelte.js';
	import Board, { boardSize } from './Board.svelte';
	import Offer from './Offer.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import OfferForm, { draftAction, emptyBundle, type Draft } from './OfferForm.svelte';
	import OfferSheet from './OfferSheet.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import YearCard from './YearCard.svelte';
	import { newsBetween, COIN } from './news.js';
	import { News } from '../news.svelte.js';
	import type { KeepOut } from '../fit.js';
	import NewsSlot from '#lib/design/table/NewsSlot.svelte';
	import UnderBoard from '#lib/design/table/UnderBoard.svelte';
	import PayoutCard from './PayoutCard.svelte';
	import Flights, { type FlightView } from '#lib/design/table/Flights.svelte';
	import { pointOf, seatPoint } from '#lib/design/table/flights.js';
	import { FLIGHT_MS, YearBeats } from './beats.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { throttle } from '#lib/audio/cue.js';
	import { useSounds } from '../sounds.svelte.js';
	import { beatCues, cuesFor, PACK, type Heard } from './sounds.js';
	import TradeTile from './TradeTile.svelte';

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
	const { name, who, isBot, online, avatar, seatSkin } = watch;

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

	/** A year's income, over the town when it is paid (`beats.svelte.ts`). */
	const yearBeats = new YearBeats(undefined, (beat) => sfx().playAll(throttle(beatCues(beat, me))));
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
	let boardWidth = $state(1000);
	let boardHeight = $state(700);
	/** Phones: the town stands upright, a comfortable tap wide, and the board area scrolls. */
	const scrolls = $derived(!wide.current && boardWidth < 640);
	/** How big a lot is drawn, in px, with the town turned that way in the board's box. */
	function lotPx(upright: boolean) {
		const b = boardSize(upright);
		return Math.min((boardWidth - 32) / b.width, (boardHeight - 16) / b.height);
	}
	/** Upright on phones, and wherever it draws the lots bigger (a tall box beside your mat). */
	const portrait = $derived(scrolls || lotPx(true) > lotPx(false));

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

	/** Your mat as a column left of the board (wide landscape windows). */
	const sideMode = $derived(sideMat.current);

	/** What floats around the playable town, kept clear of it. */
	let yearW = $state(0);
	let yearH = $state(0);
	let newsW = $state(0);
	let newsH = $state(0);
	const keepOut = $derived<KeepOut[]>([
		...(yearW ? [{ x: 8, y: 8, w: yearW, h: yearH }] : []),
		...(prefs.keepNews && newsH
			? [{ x: (boardWidth - newsW) / 2, y: boardHeight - newsH - 8, w: newsW, h: newsH }]
			: [])
	]);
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
		(): Heard | null => pub ?? null,
		(prev, now) => {
			if (now) sfx().playAll(throttle(cuesFor(prev, now, me)));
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
	const steps = $derived.by((): PromptStep[] => {
		if (!pub || phase === 'finished') return [];
		const at = ['dealing', 'keeping'].includes(phase) ? 0 : phase === 'building' ? 2 : 1;
		return ['Keep deeds', 'Trade', 'Build'].map((label, i) => ({
			label,
			now: i === at,
			done: i < at
		}));
	});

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
			<OpponentMat
				mat={mats[s]}
				pulse={gains.get(s)}
				name={name(s)}
				avatar={avatar(s)}
				bot={isBot(s)}
				online={isBot(s) || online(s)}
				turn={waitingOnlyOn(s)}
				over={phase === 'finished'}
				status={seatStatus(s)}
				onclick={canOffer(s) ? () => openOffer({ to: s }) : undefined}
				action="Make an offer to {name(s)}"
				notes={offersOf(s).length}
			>
				{#snippet contents()}{@render tilesOf(s)}{/snippet}
				{@render seatOffers(s)}
			</OpponentMat>
		{/each}
		{#each openOffers as o (o.id)}{@render offerCard(o)}{/each}
		{#if phase === 'trading' && !composing}
			<button class="btn-accent h-11" disabled={rs.busy} onclick={() => openOffer()}>
				<Icon name="swap" size={16} /> Make an offer
			</button>
		{/if}
		{#if mats[me] && hasBusinesses && !sideMode}
			<section class="rounded-2xl border border-line bg-surface p-3">
				<h3 class="mb-1.5 text-sm font-semibold">Your businesses</h3>
				<MyBusinesses {pub} {me} />
			</section>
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

{#snippet aid()}
	<Reference players={pub?.seats ?? seats.length} year={pub?.year ?? 0} {built} />
{/snippet}

{#snippet rules()}
	<HowToPlay seats={pub?.seats ?? seats.length} />
{/snippet}

{#snippet notice()}
	<StallNotice {watch} />
{/snippet}

{#snippet promptAction()}
	{#if phase === 'keeping' && canKeep}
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
		<PromptAction label="Done" disabled={rs.busy} onclick={() => send({ type: 'done' })} />
	{/if}
{/snippet}

<!-- what happens now: in your mat, or under the board when your mat is a column -->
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
			offerWaiting: !composing && (book.toMe.length > 0 || book.toPick.length > 0),
			lastOne: watch.waiting.length === 1 && watch.waiting[0] === me,
			busy: rs.busy
		})}
		action={settled || rs.busy ? promptAction : undefined}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

<!-- your side of the table: what happens now, and what you hold -->
{#snippet myMat(placement: 'bottom' | 'side')}
	{@const side = placement === 'side'}
	<PlayerMat
		{placement}
		floatIn="mat"
		prompt={side ? undefined : whatNow}
		mat={mats[me] ?? null}
		name={name(me)}
		avatar={avatar(me)}
		aside={side && hasBusinesses ? businesses : undefined}
		floating={side
			? composing
			: !!pub &&
				phase === 'trading' &&
				!wide.current &&
				(book.toMe.length > 0 || book.toPick.length > 0)}
	>
		{#snippet float()}
			{#if side}
				<div class="composer" in:fade={{ duration: 120 * motion }}>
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
				showTiles={!!pub && (phase === 'trading' || phase === 'building' || phase === 'drawing')}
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
	<h3 class="mb-1.5 text-sm font-semibold">Your businesses</h3>
	<MyBusinesses {pub} {me} />
{/snippet}

{#snippet year(row: boolean)}
	<YearCard year={pub?.year ?? 0} years={pub?.years ?? YEARS} {me} {row} />
{/snippet}

<GameShell
	title="Quayside"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[{ id: 'table', label: 'Talk & log', icon: 'list' }]}
	{panel}
	{aid}
	{rules}
	{side}
	mine={sideMode ? mine : undefined}
	mineClass="w-[19rem] 2xl:w-[22rem]"
	railClass={sideMode ? 'w-80 2xl:w-96' : 'w-96 xl:w-[28rem] 2xl:w-[32rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="qs-stage flex min-h-0 flex-1 flex-col">
		<!-- on phones the other players' side of the table, as a strip -->
		{#if !wide.current && pub}
			<ul class="strip swipe flex gap-2 px-2 pt-2 pb-1" aria-label="The other players">
				{#each others as s (s)}
					<li>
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
		<!-- on a scrolling phone the year has a row of its own; else it floats over the board -->
		{#if scrolls}<div class="px-2 pt-1.5">{@render year(true)}</div>{/if}

		<div class="relative flex min-h-0 flex-1 flex-col">
			<!-- the town, which fills the stage -->
			<div
				data-board
				class="relative min-h-0 flex-1 {scrolls
					? 'flex flex-col items-center overflow-y-auto px-2 py-2'
					: 'overflow-hidden'}"
				style:padding-bottom={scrolls && prefs.keepNews ? `${newsH + 14}px` : null}
				bind:clientWidth={boardWidth}
				bind:clientHeight={boardHeight}
			>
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
						{portrait}
						sea={scrolls ? null : { w: boardWidth, h: boardHeight, keep: keepOut }}
						class={scrolls
							? 'mx-auto w-full max-w-[26rem] shrink-0'
							: 'absolute inset-0 h-full w-full'}
					/>
				{/if}
			</div>
			{#if !scrolls}
				<div class="absolute top-2 left-2 z-10" bind:offsetWidth={yearW} bind:offsetHeight={yearH}>
					{@render year(false)}
				</div>
			{/if}
			{#if pub}
				<!-- the card stays clear of the updates you keep -->
				<div
					class="pointer-events-none absolute inset-x-0 top-0"
					style:bottom="{prefs.keepNews ? newsH + 14 : 0}px"
				>
					<PayoutCard payout={yearBeats.payout} {me} {name} />
				</div>
				<Flights {flights} />
			{/if}
			{#if prefs.keepNews}
				<NewsSlot {news} bind:width={newsW} bind:height={newsH} />
			{/if}
		</div>

		{#if sideMode}
			<!-- under a town with a harbour, the water carries on behind the prompt -->
			<div class:harbour={!portrait}><UnderBoard>{@render whatNow()}</UnderBoard></div>
		{/if}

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
			{#if canOffer(s)}
				<button
					class="btn-accent mt-3 h-11 w-full"
					onclick={() => {
						peek = null;
						openOffer({ to: s });
					}}
				>
					<Icon name="swap" size={16} /> Make an offer to {name(s)}
				</button>
			{/if}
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

	{#if ending}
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
	.harbour {
		background: var(--qs-water);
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
		border-radius: 1rem;
		border: 1.5px solid var(--accent);
		background: var(--surface);
		padding: 0.75rem;
	}
</style>
