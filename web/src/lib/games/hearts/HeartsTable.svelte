<!--
	A Hearts table for one seat: opponents as compact plates at the edges, the trick in the
	middle (each card edged in its player's colour), the prompt bar and your hand along the
	bottom. Everything shown comes from the engine snapshot; moves go out through `act`. The
	frame (top bar, panels, leaving) is the shared GameShell.
-->
<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { MediaQuery } from 'svelte/reactivity';
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import Card from '#lib/design/Card.svelte';
	import Hand from '#lib/design/Hand.svelte';
	import Prompt, { type PromptStep } from '#lib/design/Prompt.svelte';
	import UnderBoard from '#lib/design/table/UnderBoard.svelte';
	import NewsSlot from '#lib/design/table/NewsSlot.svelte';
	import { News } from '../news.svelte.js';
	import { newsBetween } from './news.js';
	import { urgency } from '../urgency.js';
	import type { Change } from '#lib/design/table/ChangePip.svelte';
	import Swap from '#lib/design/table/Swap.svelte';
	import { Pulses, Transient, watchChange } from '../changes.svelte.js';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import {
		cardName,
		faceOf,
		rankLabel,
		type Action,
		type Face,
		type HandCard,
		type PrivateView,
		type PublicView
	} from '#lib/engine/hearts.js';
	import HowToPlay from './HowToPlay.svelte';
	import Reference from './Reference.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results, { type BreakdownRow } from '#lib/screens/Results.svelte';
	import PlayersPanel from '../PlayersPanel.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { Staged } from '../staged.svelte.js';
	import { GameTable } from '../table.svelte.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';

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
	const me = $derived(snap?.me ?? rs.seat ?? 0);

	/** 0 = you (bottom), 1 = left, 2 = across (top), 3 = right. Play goes clockwise: left next. */
	const rel = (seat: number) => (seat - me + 4) % 4;
	const seatAt = (r: number) => (me + r) % 4;

	const motion = $derived(watch.motion);
	/** A short window: smaller cards in hand, so the trick keeps its room. */
	const short$ = new MediaQuery('(max-height: 800px)');

	// ---- moves -----------------------------------------------------------------------------

	/** The three cards to pass, planned before they're sent. */
	const passing = new Staged<number>(3);

	const canPass = $derived(legal.some((a) => a.type === 'pass'));
	const playable = $derived(new Set(legal.flatMap((a) => (a.type === 'play' ? [a.card] : []))));
	const myTurn = $derived(legal.length > 0 && !rs.busy);

	$effect(() => {
		// A new hand (or the pass going through) clears the selection.
		if (!canPass) passing.clear();
	});
	/** A card tapped once, waiting for its confirm (`prefs.confirmMoves`). */
	const lifted = new Staged<number>(1);
	$effect(() => {
		if (!myTurn || canPass) lifted.clear();
	});

	const send = watch.play;

	function pick(c: HandCard) {
		if (rs.busy) return;
		if (canPass) {
			passing.toggle(c.card);
		} else if (playable.has(c.card)) {
			if (prefs.confirmMoves && !lifted.has(c.card)) lifted.add(c.card);
			else play(c.card);
		}
	}

	function play(card: number) {
		lifted.clear();
		void send({ type: 'play', card });
	}

	function pass() {
		const [a, b, c] = passing.items;
		if (passing.size === 3) void send({ type: 'pass', cards: [a, b, c] });
	}

	/** Your hand, suits together (clubs, diamonds, spades, hearts) and low to high. */
	const myCards = $derived(
		// Until the deal is done the hand is only placeholders.
		pub && pub.phase !== 'dealing'
			? [...(priv?.hand ?? [])].sort((a, b) => (a.face?.id ?? 99) - (b.face?.id ?? 99))
			: []
	);

	const liftedFace = $derived(
		lifted.last === undefined ? null : (myCards.find((c) => c.card === lifted.last)?.face ?? null)
	);

	// ---- what to say -------------------------------------------------------------------------

	const receiver = $derived.by(() => {
		const d = pub?.passDirection;
		const off = d === 'left' ? 1 : d === 'across' ? 2 : d === 'right' ? 3 : 0;
		return off ? name(seatAt(off)) : null;
	});

	const waitingSeats = $derived(watch.waiting);
	const waitingNames = $derived(waitingSeats.map(name));

	const status = $derived.by((): Status => {
		const shuffling = snap?.waitingOn.includes(me)
			? 'Shuffling the deck'
			: `${list(waitingNames)} ${waitingNames.length > 1 ? 'are' : 'is'} shuffling`;
		const shared = watch.activityStatus(!!pub, {
			setup: `${list(waitingNames) || 'You'} shuffling the deck`,
			shuffling,
			revealing: pub?.phase === 'dealing' ? 'Dealing' : 'Turning cards over',
			drawing: 'Rolling'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (pub.phase === 'passing') {
			if (canPass) return turn(`Pick 3 cards for ${receiver}`);
			return wait(`Waiting for ${list(waitingNames)} to pass`);
		}
		if (myTurn) {
			if (lifted.size) return turn('Tap it again to play');
			if (pub.phase === 'firstLead') return turn('You hold the 2♣: lead it');
			return turn(pub.trick.length === 0 ? 'Your lead' : 'Your turn');
		}
		if (pub.phase === 'firstLead') return work('Finding the 2♣');
		if (pub.phase === 'exposing') return work('Nobody owned up to the 2♣: showing every hand');
		return wait(waitingNames.length ? `${list(waitingNames)} to play` : '…');
	});

	const hint = $derived.by((): string => {
		if (!pub || rs.busy) return '';
		if (pub.phase === 'passing')
			return canPass
				? 'Tap three cards to give away, then press Pass.'
				: 'Everyone passes at once; the cards arrive together.';
		if (myTurn) {
			if (lifted.size) return 'Or press Play. Tap another card to change your mind.';
			if (pub.phase === 'firstLead') return 'Every hand starts with the 2♣.';
			if (pub.trick.length === 0)
				return pub.heartsBroken
					? 'Lead any card. Dim cards can’t be played.'
					: 'Lead any card but a heart: hearts aren’t broken yet.';
			return 'Follow the suit led if you can. Dim cards can’t be played.';
		}
		return 'Each heart is a point and the Q♠ is 13. Fewest points wins.';
	});
	const steps = $derived.by((): PromptStep[] => {
		if (!pub || pub.phase === 'finished' || pub.phase === 'dealing') return [];
		const passes = pub.passDirection !== 'hold';
		const passingNow = pub.phase === 'passing' || pub.phase === 'receiving';
		return [
			...(passes ? [{ label: 'Pass', now: passingNow, done: !passingNow }] : []),
			{ label: `Trick ${Math.min(pub.tricksDone + 1, 13)} of 13`, now: !passingNow }
		];
	});

	// Where a trick card sits (centre, in % of the trick area), toward the seat that played it.
	// A plus shape where no card covers another's index; and where cards fly from/to.
	const SPOT = [
		{ x: 50, y: 73 },
		{ x: 16, y: 50 },
		{ x: 50, y: 27 },
		{ x: 84, y: 50 }
	];
	const FROM = [
		{ x: 0, y: 160 },
		{ x: -190, y: 0 },
		{ x: 0, y: -160 },
		{ x: 190, y: 0 }
	];

	/** How long a finished trick stays before it sweeps to its winner. */
	const TRICK_HOLD = 2000;

	// ---- the last trick lingers, then sweeps to whoever took it ---------------------------------

	const linger = new Transient<true>();
	const lingering = $derived(linger.value !== null);
	watchChange(
		() => pub?.tricksDone ?? 0,
		(prev, done) => {
			if (done > prev && pub?.lastTrick) linger.show(true, TRICK_HOLD);
		}
	);
	const sweep = $derived(pub?.lastTrick ? FROM[rel(pub.lastTrick.winner)] : { x: 0, y: 0 });

	const table = $derived.by((): { seat: number; face: Face | null }[] => {
		if (!pub) return [];
		if (pub.trick.length === 0 && lingering && pub.lastTrick) {
			const t = pub.lastTrick;
			return t.cards.map((id, i) => ({ seat: (t.leader + i) % 4, face: faceOf(id) }));
		}
		return pub.trick;
	});

	// ---- points taken: a pill in place of the seat's points, after the trick has swept ----------

	const POINTS_HOLD = 5000;
	const pointChanges = new Pulses<Change>();
	let changeKey = 0;
	/** Points a seat has so far: what it's banked plus what this hand has cost it. */
	const total = (seat: number) => (pub?.scores[seat] ?? 0) + (pub?.handPoints[seat] ?? 0);
	watchChange(
		() => (pub ? [0, 1, 2, 3].map(total) : null),
		(prev, next) => {
			if (!prev || !next) return;
			next.forEach((n, seat) => {
				// A shot moon moves points off the shooter: only what others gained is news.
				if (n > prev[seat])
					pointChanges.show(
						seat,
						{ n: n - prev[seat], key: ++changeKey, delay: TRICK_HOLD / 2, hold: POINTS_HOLD },
						TRICK_HOLD / 2 + POINTS_HOLD
					);
			});
		}
	);
	// ---- table log (what this browser saw) -----------------------------------------------------

	interface Entry {
		id: number;
		text: string;
	}
	let feed = $state<Entry[]>([]);
	let feedId = 0;
	let seenHands = -1;
	let seenTricks = -1;
	const short = (id: number) => {
		const f = faceOf(id);
		return `${rankLabel(f.rank)}${{ clubs: '♣', diamonds: '♦', spades: '♠', hearts: '♥' }[f.suit]}`;
	};
	function note(text: string) {
		feed = [{ id: ++feedId, text }, ...feed].slice(0, 80);
	}
	$effect(() => {
		if (!pub) return;
		const hands = pub.history.length;
		const tricks = pub.tricksDone;
		untrack(() => {
			if (seenHands >= 0 && hands > seenHands) {
				const h = pub.history[hands - 1];
				note(
					h.moon !== null
						? `${who(h.moon)} shot the moon in hand ${hands}!`
						: `Hand ${hands} scored: ${h.points.map((p, s) => `${who(s)} ${p}`).join(', ')}.`
				);
			}
			if (seenTricks >= 0 && tricks > seenTricks && pub.lastTrick) {
				const t = pub.lastTrick;
				note(`${who(t.winner)} took ${t.cards.map(short).join(' ')} (led by ${who(t.leader)}).`);
			}
			seenHands = hands;
			seenTricks = tricks;
		});
	});

	/** If you keep updates: points taken and hands scored, queued until you've read them. */
	const news = new News();
	let newsWas: PublicView | null = null;
	$effect(() => {
		const p = pub;
		if (!p) return;
		untrack(() => {
			if (newsWas && p.history.length < newsWas.history.length) {
				news.clear();
				newsWas = null;
			}
			if (prefs.keepNews) {
				const n = newsBetween(newsWas, p, { who });
				if (n) news.add(n);
			}
			newsWas = p;
		});
	});
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	// ---- the end ------------------------------------------------------------------------------

	const over = $derived(watch.over);
	const ending = $derived.by(() => {
		const e = watch.ending(pub?.outcome ?? [], 'tampered with the deck');
		if (!e) return null;
		const breakdown: BreakdownRow[] = (pub?.history ?? []).map((h, i) => ({
			label: String(i + 1),
			points: h.points,
			note: h.moon !== null ? '🌙' : undefined,
			flagged: h.revoke !== null ? [h.revoke] : []
		}));
		return { ...e, breakdown };
	});

	const PASS_TEXT = {
		left: 'Pass left',
		right: 'Pass right',
		across: 'Pass across',
		hold: 'No passing'
	};

	const target = $derived((rs.room?.config as { targetScore?: number })?.targetScore ?? 100);
</script>

{#snippet points(seat: number)}
	<Swap change={pointChanges.get(seat)}>
		<span class="tabular-nums">
			{pub?.scores[seat] ?? 0}
		</span>{#if (pub?.handPoints[seat] ?? 0) > 0}<span class="ml-1 font-semibold text-on-table-hot">
				+{pub?.handPoints[seat]}
			</span>{/if}
	</Swap>
{/snippet}

{#snippet plate(r: number)}
	{@const seat = seatAt(r)}
	{@const count = pub?.handSizes[seat] ?? 0}
	{@const turn = (snap?.waitingOn ?? []).includes(seat) && snap?.activity === 'playing'}
	<div
		class="plate flex items-center gap-2.5 rounded-2xl bg-black/25 p-2 pr-3.5 {r === 1 || r === 3
			? 'max-sm:flex-col max-sm:p-2 max-sm:text-center'
			: ''}"
		class:turn
	>
		<SeatChip
			{seat}
			name={name(seat)}
			avatar={avatar(seat)}
			size="lg"
			online={isBot(seat) || online(seat) || seat === me}
			bot={isBot(seat)}
		/>
		<div class="min-w-0 leading-tight">
			<p class="max-w-[5rem] truncate text-base font-bold sm:max-w-[10rem]">
				{seat === me ? 'You' : name(seat)}
			</p>
			<p class="mt-0.5 flex items-center gap-1.5 text-sm text-on-table-soft max-sm:justify-center">
				<span class="font-semibold text-on-table">
					{@render points(seat)}<span class="font-normal text-on-table-soft">&nbsp;pts</span>
				</span>
				{#if r !== 0}
					<span class="inline-flex items-center gap-1 max-sm:hidden" title="{count} cards">
						<span class="mini-fan" data-seat={seat} style={seatSkin(seat)}>
							{#each { length: Math.min(3, Math.max(1, count)) } as _, i (i)}
								<span class="mini-back"></span>
							{/each}
						</span>{count}
					</span>
				{/if}
			</p>
		</div>
	</div>
	{#if pub?.phase === 'passing' && pub.passed[seat]}
		<span class="tag" transition:fade={{ duration: 150 * motion }}>Passed</span>
	{:else if pub?.phase === 'firstLead' && pub.declined[seat]}
		<span class="tag">No 2♣</span>
	{/if}
{/snippet}

{#snippet panel(id: string)}
	{#if id === 'scores'}
		<ol class="space-y-1">
			{#each [...(pub?.scores ?? [0, 0, 0, 0]).keys()].sort((a, b) => (pub?.scores[a] ?? 0) - (pub?.scores[b] ?? 0)) as s (s)}
				<li class="flex items-center gap-3 rounded-xl px-2 py-2 {s === me ? 'bg-surface-2' : ''}">
					<SeatChip
						seat={s}
						name={name(s)}
						avatar={avatar(s)}
						size="sm"
						bot={isBot(s)}
						online={isBot(s) || online(s) || s === me}
					/>
					<span class="min-w-0 flex-1 truncate text-sm font-medium">
						{name(s)}{#if s === me}<span class="text-ink-soft">&nbsp;(you)</span>{/if}
					</span>
					{#if (pub?.handPoints[s] ?? 0) > 0}
						<span class="text-sm text-danger tabular-nums">+{pub?.handPoints[s]}</span>
					{/if}
					<span class="w-8 text-right text-lg font-semibold tabular-nums">
						{pub?.scores[s] ?? 0}
					</span>
				</li>
			{/each}
		</ol>
		<p class="mt-3 px-2 text-sm text-ink-soft">
			Lowest score wins. The game ends when someone reaches {target}.
		</p>
		{#if pub?.history.length}
			<h3 class="mt-6 px-2 text-sm font-semibold">Hand by hand</h3>
			<div class="mt-2 overflow-hidden rounded-xl border border-line">
				<table class="w-full text-sm tabular-nums">
					<thead class="bg-surface-2 text-ink-soft">
						<tr>
							<th class="px-3 py-2 text-left font-medium">#</th>
							{#each [0, 1, 2, 3] as s (s)}
								<th class="px-2 py-2 text-right font-medium">
									<span class="inline-flex items-center gap-1">
										<SeatMark seat={s} size={10} />{who(s).slice(0, 5)}
									</span>
								</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each pub.history as h, i (i)}
							<tr class="border-t border-line">
								<td class="px-3 py-1.5 whitespace-nowrap text-ink-soft">
									{i + 1}{h.moon !== null ? ' 🌙' : ''}
								</td>
								{#each h.points as p, s (s)}
									<td
										class="px-2 py-1.5 text-right {h.revoke === s
											? 'font-semibold text-danger'
											: p === 0
												? 'text-ink-soft'
												: ''}"
									>
										{p}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{:else if id === 'players'}
		<PlayersPanel {watch} seats={[0, 1, 2, 3]} />
	{:else if feed.length}
		<ol class="space-y-0.5 text-sm">
			{#each feed as e (e.id)}
				<li
					class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2"
					in:fade={{ duration: 150 * motion }}
				>
					{e.text}
				</li>
			{/each}
		</ol>
	{:else}
		<p class="text-sm text-ink-soft">Tricks and scores show up here as they happen.</p>
	{/if}
{/snippet}

{#snippet notice()}
	<StallNotice {watch} />
{/snippet}

{#snippet passButton()}
	<StagedActions
		label={`Pass ${passing.size}/3`}
		disabled={passing.size !== 3 || rs.busy}
		onconfirm={pass}
		onundo={passing.size ? () => passing.undo() : null}
	/>
{/snippet}

{#snippet playButton()}
	<StagedActions
		label={liftedFace ? `Play ${cardName(liftedFace)}` : 'Play'}
		disabled={rs.busy || lifted.last === undefined}
		onconfirm={() => lifted.last !== undefined && play(lifted.last)}
		onundo={() => lifted.clear()}
		undo="cancel"
	/>
{/snippet}

{#snippet aid()}
	<Reference pass={pub?.passDirection ?? null} {target} />
{/snippet}

{#snippet rules()}
	<HowToPlay {target} />
{/snippet}

<GameShell
	title="Hearts"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[
		{ id: 'scores', label: 'Scores', icon: 'trophy' },
		{ id: 'log', label: 'Log', icon: 'list' },
		{ id: 'players', label: 'Players', icon: 'people' }
	]}
	{panel}
	{aid}
	onLeave={leave}
	{practice}
	{over}
	{home}
	{rules}
>
	<!-- the whole stage is felt: the trick, your hand and the prompt lie straight on it -->
	<div class="felt relative flex min-h-0 flex-1 flex-col">
		<div
			data-board
			class="arena relative min-h-0 flex-1 px-2 pt-3 sm:px-6 sm:pt-5"
			class:kept={prefs.keepNews}
		>
			<div class="[grid-area:top] flex flex-col items-center gap-1">{@render plate(2)}</div>
			<div class="[grid-area:left] flex flex-col items-start justify-center gap-1">
				{@render plate(1)}
			</div>
			<div class="[grid-area:right] flex flex-col items-end justify-center gap-1">
				{@render plate(3)}
			</div>

			<!-- yours takes the free corner, so the trick has the height -->
			<div class="own absolute left-2 flex flex-col items-start gap-1 sm:left-6">
				{@render plate(0)}
			</div>

			<div class="middle [grid-area:center] relative grid min-h-0 place-items-center">
				<div class="relative aspect-square w-[min(100cqw,100cqh_-_1.5rem,26rem)]">
					{#each table as t (t.seat + ':' + (t.face?.id ?? 'x'))}
						<div
							class="trick absolute w-[30%]"
							style="left: {SPOT[rel(t.seat)].x}%; top: {SPOT[rel(t.seat)]
								.y}%; transform: translate(-50%, -50%) rotate({((t.seat * 5) % 7) -
								3}deg); --ring: var(--seat-{t.seat})"
							in:fly={{ ...FROM[rel(t.seat)], duration: 260 * motion, opacity: 0 }}
							out:fly={{ ...sweep, duration: 360 * motion, opacity: 0 }}
						>
							<Card face={t.face} class="w-full" />
							{#if t.face}<span class="sr-only">
									{name(t.seat)} played the {cardName(t.face)}
								</span>{/if}
						</div>
					{/each}
					{#if lingering && pub?.lastTrick && pub.trick.length === 0}
						<p
							class="absolute -bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-xs font-medium whitespace-nowrap"
							transition:fade={{ duration: 150 * motion }}
						>
							<SeatMark seat={pub.lastTrick.winner} size={10} />
							{pub.lastTrick.winner === me ? 'You take' : `${name(pub.lastTrick.winner)} takes`} the trick
						</p>
					{/if}
					{#if pub && pub.phase === 'passing'}
						<div class="absolute inset-0 grid place-items-center text-center">
							<div class="card-note">
								<p class="text-sm font-semibold text-ink-soft">Hand {pub.handNumber + 1}</p>
								<p class="mt-1 text-2xl font-bold">{PASS_TEXT[pub.passDirection]}</p>
							</div>
						</div>
					{:else if pub && pub.phase === 'playing' && table.length === 0 && !lingering}
						<div
							class="absolute inset-0 grid place-items-center text-center"
							transition:fade={{ duration: 150 * motion }}
						>
							<p class="card-note text-xl font-bold">
								{pub.heartsBroken ? 'Hearts are broken' : 'Hearts not broken yet'}
							</p>
						</div>
					{/if}
				</div>
			</div>
			{#if prefs.keepNews}
				<!-- bottom of the table on a phone, its free top corner on a wider screen -->
				<div
					class="pointer-events-none absolute inset-0 sm:right-auto sm:bottom-auto sm:h-32 sm:w-[32%]"
				>
					<div class="pointer-events-auto"><NewsSlot {news} /></div>
				</div>
			{/if}
		</div>

		<!-- you: your plate, your hand on the felt, and the prompt below -->
		<div class="flex flex-none flex-col items-center gap-1 px-2">
			<Hand
				cards={myCards}
				key={(c) => c.card}
				label={(c) => (c.face ? cardName(c.face) : 'Hidden card')}
				enabled={(c) => myTurn && (canPass || playable.has(c.card))}
				selected={(c) => passing.has(c.card) || lifted.has(c.card)}
				active={myTurn}
				toggles={canPass}
				onpick={pick}
				most={short$.current ? 96 : 120}
				class="mx-auto max-w-5xl px-1 pt-4 pb-6"
			>
				{#snippet face(c)}
					<Card face={c.face} class="w-full" />
				{/snippet}
			</Hand>
		</div>
		<UnderBoard>
			<Prompt
				headline={status.text}
				{hint}
				tone={status.tone}
				seats={status.tone === 'wait' ? waitingSeats : []}
				{steps}
				big
				urgency={urgency({
					tone: status.tone,
					busy: rs.busy,
					open: pub?.phase === 'playing' && !lifted.size
				})}
				action={canPass ? passButton : lifted.size ? playButton : undefined}
				notice={watch.notice ? notice : undefined}
			/>
		</UnderBoard>
	</div>
	{#if ending}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			breakdown={ending.breakdown}
			rule="Lowest score wins"
			{home}
			{again}
		/>
	{/if}
</GameShell>

<style>
	.felt {
		background:
			repeating-linear-gradient(45deg, rgb(255 255 255 / 0.022) 0 2px, transparent 2px 5px),
			repeating-linear-gradient(-45deg, rgb(0 0 0 / 0.07) 0 2px, transparent 2px 5px),
			radial-gradient(
				ellipse 80% 65% at 50% 42%,
				color-mix(in srgb, var(--table) 85%, white),
				var(--table-2)
			);
		color: var(--on-table);
	}
	.middle {
		container-type: size;
	}
	/* the same height with a full hand or none, so the table above never moves */
	.felt :global(.hand) {
		min-height: calc(var(--w) * 1.4 + 2.5rem);
	}
	.card-note {
		border-radius: 1rem;
		background: var(--surface);
		padding: 0.9rem 1.4rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	/* kept updates have their own room at the top, so they never cover the trick */
	@media (max-width: 639px) {
		.arena.kept {
			padding-bottom: 8rem;
		}
		.arena.kept .own {
			bottom: 8.5rem;
		}
	}
	.own {
		bottom: 0.5rem;
	}
	.arena {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas:
			'top top top'
			'left center right';
	}
	.plate {
		transition:
			box-shadow 0.2s,
			background-color 0.2s;
	}
	.plate.turn {
		background: rgb(0 0 0 / 0.35);
		box-shadow: 0 0 0 2px var(--accent);
	}
	/* The backs of an opponent's hand, in their own card back. */
	.mini-fan {
		display: inline-flex;
	}
	.mini-back {
		display: inline-block;
		width: 0.7rem;
		height: 0.95rem;
		border-radius: 2px;
		background:
			repeating-linear-gradient(45deg, rgb(255 255 255 / 0.08) 0 1px, transparent 1px 4px),
			linear-gradient(160deg, var(--back-a), var(--back-b));
		box-shadow: 0 0 0 1px rgb(255 255 255 / 0.3);
	}
	.mini-back + .mini-back {
		margin-left: -0.4rem;
	}
	.trick :global(.card) {
		box-shadow:
			0 0 0 2.5px var(--ring),
			var(--shadow-card);
	}
	.tag {
		border-radius: 999px;
		background: rgb(0 0 0 / 0.3);
		padding: 0.1rem 0.6rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--on-table-soft);
	}
</style>
