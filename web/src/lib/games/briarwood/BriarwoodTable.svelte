<!--
	A Briarwood table for one seat: the woods, your mat (prompt, hand, actions, and your faction's
	tracks or Edict beside them), the other side's mat beside the board (wide) or as a strip. A
	move is planned on the board (tap an action, then glades) and sent with one confirm; picks from
	your hand (an ambush, a discard, Edict cards) are planned on the hand. Everything shown comes
	from the engine snapshot; the engine checks every move.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { TableProps } from '../registry.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import ChoiceTray from '#lib/design/table/ChoiceTray.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import Flights from '#lib/design/table/Flights.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import { compactLandscape, tableSideMat } from '#lib/design/table/placement.svelte.js';
	import type { View } from '#lib/games/fit.js';
	import GameShell, { type ShellPanel } from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { turn, wait, work, type Status } from '../watch.svelte.js';
	import BeatView from './BeatView.svelte';
	import FxLayer from '#lib/fx/FxLayer.svelte';
	import Board from './Board.svelte';
	import TurnActions from './choose/TurnActions.svelte';
	import { noMarks } from './draft.js';
	import { winRule } from './ending.js';
	import { eventText } from './eventText.logic.js';
	import { gladeFacts } from './explain.js';
	import BoardSheet from './faction/BoardSheet.svelte';
	import { createFeeds } from './feeds.svelte.js';
	import HowToPlay from './HowToPlay.svelte';
	import { matFor } from './mat.js';
	import PileSheet from './PileSheet.svelte';
	import Piles from './Piles.svelte';
	import { ofType } from './plan.js';
	import Reading from './Reading.svelte';
	import Reference from './Reference.svelte';
	import Portrait from './rules/Portrait.svelte';
	import MyMat from './seats/MyMat.svelte';
	import Rivals from './seats/Rivals.svelte';
	import SidePanel from './SidePanel.svelte';
	import { Planner } from './turn/planner.svelte.js';
	import { rehearsal, type Rehearsal } from './turn/rehearse.js';
	import { turnTrack } from './track.js';
	import { headline, hintFor, waitingHint } from './words.js';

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
		rehearse
	}: TableProps<Action> & {
		/** For the design pages: a move to have planned when the table opens. */
		rehearse?: Rehearsal;
	} = $props();
	const watch = new GameTable<PublicView, PrivateView, Action>(() => ({
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		skins
	}));
	provideArt(() => artRoot('briarwood', watch.art));
	const { name, avatar } = watch;
	const wide = new MediaQuery('(min-width: 1024px)');
	/** Room under the board for a headline that says it all. */
	const roomy = new MediaQuery('(min-width: 1280px)');
	const p = new Planner(
		() => ({
			pub: watch.pub,
			priv: watch.priv,
			legal: watch.legal,
			me: watch.snap?.me ?? rs.seat ?? 0,
			busy: rs.busy,
			wide: roomy.current,
			confirms: prefs.confirmMoves,
			name,
			play: watch.play
		}),
		// read once: a rehearsal is set up as the table opens
		(() => (rehearse ? rehearsal(rehearse) : undefined))()
	);
	const feeds = createFeeds(() => ({ pub: p.pub, me: p.me, myTurn: p.myTurn, name }));
	const { happen } = feeds;
	const pub = $derived(p.pub);
	const tutorial = useTutorial();

	$effect(() => {
		if (!tutorial?.active) return;
		const draftState = {
			mode: p.mode,
			draft: p.draft,
			from: p.from,
			mill: p.mill,
			picks: p.picks,
			edictCard: p.edictCard,
			edictPlan: p.edictPlan,
			itemPicks: p.itemPicks,
			reading: p.reading,
			choosing: p.choosing
		};
		untrack(() => tutorial.reportDraft(draftState));
	});

	/** The woods' room the piles take: a stack down the left, or the chip in a short or slim one. */
	const PILES = { w: 106, tall: 440, wide: 560, chip: { x: 0, y: 0, w: 110, h: 70 } };
	/** A glade, or a seat's side of the table, opened to be looked at. */
	let looking = $state<number | null>(null);
	let visiting = $state<number | null>(null);

	// ---- what to say -------------------------------------------------------------------------

	const status = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling',
			revealing: 'Drawing',
			drawing: 'Rolling'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (pub.phase.type === 'over') return wait('Game over');
		if (p.myTurn && p.say) return turn(headline(p.say));
		return wait('Waiting');
	});
	const hint = $derived.by(() => {
		if (!pub || rs.busy || pub.phase.type === 'over') return '';
		if (p.myTurn) return p.say ? hintFor(p.say) : '';
		return waitingHint(pub, name);
	});

	/** Where the turn is, for the turn bar (empty in setup and at the end). */
	const track = $derived(pub ? turnTrack(pub) : []);

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'played a card they didn’t hold'));
	/** R12.1: a claim about a hidden card that turned out false. */
	const forfeit = $derived(pub?.events.find((e) => e.type === 'forfeit'));
	const sideMode = $derived(tableSideMat.current);
	const noRailSide = $derived(sideMode && !wide.current);
	const shortSide = $derived(compactLandscape.current && !wide.current);
	const showTray = $derived(
		!shortSide &&
			p.crowded &&
			(sideMode || !p.choosing) &&
			(!p.draft || p.choosing || p.myPrompt?.type === 'effects')
	);

	/**
	 * Beside the board the others' mats already show their sides, and the column is narrow: the
	 * Factions panel is for smaller windows, and for a hand you have been shown.
	 */
	const panels = $derived<ShellPanel[]>([
		{ id: 'log', label: 'Log', icon: 'list' },
		...(wide.current && !watch.priv?.seen.length
			? []
			: [{ id: 'factions', label: 'Factions', icon: 'shield' } as const])
	]);
</script>

{#snippet panel(id: string)}
	<SidePanel
		{id}
		{watch}
		{pub}
		priv={watch.priv}
		me={p.me}
		pile={p.pile}
		edictPlan={p.edictPlan}
		{name}
	/>
{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference {track} seat={p.me} />{/snippet}
{#snippet crest()}<Portrait faction="marquise" size={48} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet side()}
	<Rivals {watch} {p} variant="rail" pulse={feeds.pulse} onvisit={(s) => (visiting = s)} />
{/snippet}
{#snippet action(mode: 'all' | 'bar' = 'bar')}<TurnActions {p} side={sideMode} {mode} />{/snippet}
{#snippet actionBar()}{@render action('bar')}{/snippet}
{#snippet actionAll()}{@render action('all')}{/snippet}
{#snippet whatNow(stacked: boolean, big: boolean)}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={status.tone === 'wait' ? watch.waiting : []}
		phases={track}
		{stacked}
		urgency={big && !stacked
			? urgency({ tone: status.tone, busy: rs.busy, open: p.openTurn })
			: undefined}
		action={stacked ? actionAll : actionBar}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}
{#snippet inMat()}{@render whatNow(false, true)}{/snippet}
{#snippet inColumn()}{@render whatNow(true, false)}{/snippet}
{#snippet underBoard()}{@render whatNow(false, true)}{/snippet}
{#snippet crowdedTray()}
	<ChoiceTray
		title={status.text}
		oncancel={p.edicting && p.edictCard ? () => (p.edictCard = null) : undefined}
	>
		<TurnActions {p} side={sideMode} mode="tray" />
	</ChoiceTray>
{/snippet}
{#snippet beats()}
	{#if happen.beat && pub}
		{#key happen.beat.id}
			<BeatView beat={happen.beat.beat} ms={happen.beat.ms} {pub} {name} />
		{/key}
	{/if}
{/snippet}
{#snippet woods(sea: StageRoom & { left?: number }, transformView?: (base: View) => View)}
	{#if pub}
		<Board
			{pub}
			{sea}
			{transformView}
			targets={p.targets}
			picked={p.from ?? (p.draft ? null : p.mill)}
			marks={p.move?.marks ?? noMarks()}
			ontap={p.myTurn ? p.tap : undefined}
			oninspect={(g) => (looking = g)}
			facts={(g) => gladeFacts(pub, g, name).join('\n')}
			forests={p.forests}
			pawnGhost={p.pawnGhost}
			onforest={p.myTurn ? p.tapForest : undefined}
			fresh={happen.placed}
			hit={happen.hit}
			trail={happen.trail}
			pops={happen.pops}
			plots={watch.priv?.plots ?? []}
		/>
	{/if}
{/snippet}
{#snippet myMat(placement: 'bottom' | 'side')}
	<MyMat
		{p}
		{placement}
		mat={feeds.myMat(pub ? matFor(pub, p.me) : undefined)}
		{name}
		avatar={avatar(p.me)}
		profile={watch.publicProfile(p.me)}
		prompt={placement === 'bottom' ? inMat : shortSide ? inColumn : undefined}
		onfaction={() => (visiting = p.me)}
	/>
{/snippet}
{#snippet matSide()}{@render myMat('side')}{/snippet}

<GameShell
	title="Briarwood"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	{panels}
	{panel}
	{reference}
	{crest}
	{rules}
	rulebook
	{side}
	tone="plate"
	mine={sideMode ? matSide : undefined}
	mineClass={noRailSide ? 'w-[clamp(14rem,34vw,18rem)]' : 'w-[clamp(16rem,24vw,25rem)]'}
	railClass={sideMode ? 'w-[clamp(16rem,24vw,25rem)]' : 'w-96 xl:w-[26rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="flex min-h-0 flex-1 flex-col">
		<Flights flights={feeds.flights} />
		{#if !wide.current && !noRailSide && pub}
			<div class="flex items-center gap-2 pr-2">
				<div class="min-w-0 flex-1">
					<Rivals {watch} {p} variant="strip" pulse={feeds.pulse} onvisit={(s) => (visiting = s)} />
				</div>
				<div class="shrink-0 pt-2"><Piles {pub} compact onopen={(tab) => (p.pileTab = tab)} /></div>
			</div>
		{/if}
		<!-- the whole stage is woods: the glades are fitted clear of what floats on it -->
		<Stage
			class="bw-stage"
			news={feeds.news}
			prompt={sideMode && !shortSide ? underBoard : undefined}
			tray={showTray ? crowdedTray : undefined}
			over={beats}
		>
			{#snippet children(room)}
				{#if pub}
					{@const stack =
						wide.current && room.h >= PILES.tall && room.w >= PILES.wide ? PILES.w : 0}
					{@const chip = (wide.current || noRailSide) && !stack}
					{#if wide.current || noRailSide}
						<div class="absolute top-2 left-2 z-10" data-tut="piles">
							<Piles {pub} compact={chip} onopen={(tab) => (p.pileTab = tab)} />
						</div>
					{/if}
					{@const stageRoom = {
						...room,
						left: stack,
						keep: stack
							? [...room.keep, { x: 0, y: 0, w: stack, h: room.h }]
							: chip
								? [...room.keep, PILES.chip]
								: room.keep
					}}
					<PanZoom room={stageRoom} of="the woods" children={woods} />
				{/if}
			{/snippet}
		</Stage>
		{#if !sideMode}{@render myMat('bottom')}{/if}
	</div>
	{#if pub}
		<PileSheet
			bind:tab={p.pileTab}
			{pub}
			take={p.mode === 'oddJobs' && p.myTurn
				? {
						cards: ofType(p.legal, 'oddJobs').map((a) => a.card),
						run: (card) =>
							(p.draft = ofType(p.legal, 'oddJobs').find((a) => a.card === card) ?? null)
					}
				: null}
		/>
	{/if}
	{#if pub && looking !== null}
		<Sheet
			bind:open={() => looking !== null, (v) => (looking = v ? looking : null)}
			title="Glade {looking + 1}"
		>
			<ul class="flex flex-col gap-1.5 text-sm">
				{#each gladeFacts(pub, looking, name) as line (line)}<li>{line}</li>{/each}
			</ul>
		</Sheet>
	{/if}
	{#if pub}
		<BoardSheet {pub} bind:seat={visiting} me={p.me} {name} pile={p.pile} edictPlan={p.edictPlan} />
	{/if}
	<Reading {p} />
	{#if ending && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={forfeit ? eventText(forfeit, name) : ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule={pub ? winRule(pub) : undefined}
			{home}
			{again}
		/>
	{/if}
	<FxLayer player={feeds.fx} />
</GameShell>

<style>
	:global(.bw-stage) {
		background: var(--bw-ground);
		color: var(--ink);
	}
</style>
