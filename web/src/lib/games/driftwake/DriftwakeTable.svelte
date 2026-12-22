<!--
	A Driftwake table (M16): `GameShell tone="plate"`, painted star-chart surround, Dispatch &
	Armory with painted cards and maker badges, `SeatPanel compact` rivals in the rail, `TurnBar` +
	`PhaseTrack` under the board, `FxLayer` anchored to board and seats, `DiceRoll` hazard dice,
	and `useBed` ambience/music.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { TableProps } from '../registry.js';
	import { earlySideMat } from '#lib/design/table/placement.svelte.js';
	import Stage from '#lib/design/table/Stage.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import FxLayer from '#lib/fx/FxLayer.svelte';
	import { FxPlayer } from '#lib/fx/fx.svelte.js';
	import { artRoot, cssUrl, provideArt } from '#lib/skins/art.js';
	import { useBed } from '#lib/audio/beds.svelte.js';
	import { voiceOf } from '#lib/audio/cue.js';
	import { urgency } from '../urgency.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import Bonus from './board/Bonus.svelte';
	import TableBoard from './board/TableBoard.svelte';
	import SidePanel from './SidePanel.svelte';
	import { endingOf } from './ending.js';
	import BeatView from './BeatView.svelte';
	import Decision from './choose/Decision.svelte';
	import PromptMove from './choose/PromptMove.svelte';
	import MyMat from './seats/MyMat.svelte';
	import Rivals from './seats/Rivals.svelte';
	import Reference from './Reference.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Sheets from './look/Sheets.svelte';
	import { Look } from './look/look.svelte.js';
	import { createFeeds } from './feeds.svelte.js';
	import { fxOfEvents } from './fx.js';
	import { matFor } from './mat.js';
	import { paint } from './paint.js';
	import { turnTrack } from './track.js';
	import { createPlanner } from './turn/planner.svelte.js';
	import { rehearse as setUp, type Rehearsal } from './turn/rehearse.js';
	import { RULES } from './data.js';
	import { myTurnText, promptHint } from './prompt.logic.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';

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
		/** For the design pages: a move to have planned, or a sheet open, as the table opens. */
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
	provideArt(() => artRoot('driftwake', watch.art));
	const tutorial = useTutorial();
	const { name, avatar } = watch;

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const priv = $derived(watch.priv);
	const me = $derived(snap?.me ?? rs.seat ?? 0);
	const motion = $derived(watch.motion);
	const wide = new MediaQuery('(min-width: 1024px)');
	const sideMode = $derived(earlySideMat.current);
	const mats = $derived(pub ? pub.players.map((_, s) => matFor(pub, s)) : []);
	const others = $derived(pub ? pub.players.map((_, s) => s).filter((s) => s !== me) : []);

	const plan = createPlanner({
		pub: () => pub,
		priv: () => priv,
		legal: () => watch.legal,
		me: () => me,
		busy: () => rs.busy,
		name: (s) => name(s),
		play: (a) => watch.play(a)
	});
	const myMove = $derived(plan.myMove);
	const feeds = createFeeds({
		pub: () => pub,
		me: () => me,
		myMove: () => myMove,
		name: (s) => name(s),
		mats: () => mats
	});
	const happen = feeds.happen;
	const look = new Look();

	// ---- effects & bed -----------------------------------------------------------------------

	const fx = new FxPlayer((seat) =>
		seat == null ? {} : voiceOf(seat, me, pub?.players.length ?? 2)
	);
	$effect(() => () => fx.clear());
	let fxSeed = 1;
	let fxSeen: number | null = null;
	$effect(() => {
		const p = pub;
		if (!p) return;
		untrack(() => {
			if (fxSeen !== null && p.seq < fxSeen) fxSeen = null;
			if (fxSeen !== null && p.seq > fxSeen && motion) {
				const fresh = p.events.slice(Math.max(0, p.events.length - (p.seq - fxSeen)));
				const calls = fxOfEvents(fresh);
				if (calls.length) fx.playAll(calls, ++fxSeed);
			}
			fxSeen = p.seq;
		});
	});

	useBed('driftwake', () => !!happen.beat);

	let rehearsed = false;
	$effect(() => {
		if (rehearsed || !rehearse || !pub || !myMove) return;
		rehearsed = true;
		untrack(() => setUp(rehearse, { plan, look, legal: watch.legal, me }));
	});

	$effect(() => {
		if (!tutorial?.active) return;
		const draft = {
			hasDraft: !!plan.draft,
			draftType: plan.draft?.action.type ?? null,
			composing: plan.composing,
			chooserOpen: !!plan.shown,
			pickedContract: plan.picked.contract,
			pickedArmory: plan.picked.armory,
			pickedCrew: plan.picked.crew,
			pickedCard: plan.picked.card
		};
		untrack(() => tutorial.reportDraft(draft));
	});

	// ---- what to say -------------------------------------------------------------------------

	const waitingNames = $derived(watch.waiting.map(name));
	const status = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling decks',
			revealing: 'Dealing',
			drawing: 'Rolling'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (pub.phase === 'over') return wait('Game over');
		if (myMove) {
			if (plan.draft) return turn('Confirm your move');
			if (plan.composing) return turn('Your terms');
			if (plan.asked) return turn(plan.asked.title);
			return turn(myTurnText(pub, plan.missionLeader));
		}
		return wait(waitingNames.length ? `${list(waitingNames)} to act` : '…');
	});
	const hint = $derived(
		pub
			? promptHint({
					pub,
					me,
					busy: rs.busy,
					draft: !!plan.draft,
					composing: plan.composing,
					retap: plan.retap,
					asked: plan.asked,
					myMove,
					mode: plan.mode,
					name
				})
			: ''
	);
	const phases = $derived(pub ? turnTrack(pub.phase) : []);

	const ending = $derived(
		pub
			? endingOf(watch.ending(pub.outcome ?? [], 'broke a promise about their hand'), pub, name)
			: null
	);
	/** Your own planning with nothing asked of you or waiting to be confirmed. */
	const openTurn = $derived(
		plan.missionLeader && pub?.phase === 'planning' && !plan.draft && !plan.asked
	);
</script>

{#snippet panel(id: string)}
	<SidePanel {id} {watch} {pub} {priv} {me} />
{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet aid()}<Reference phase={pub?.phase} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<img src={paint.leader()} alt="" class="size-9 object-contain" />{/snippet}
{#snippet action()}<PromptMove {plan} busy={rs.busy} />{/snippet}
{#snippet side()}
	<Rivals variant="rail" {watch} seats={others} {mats} onship={look.openShip} />
{/snippet}
{#snippet decisionTray()}
	<Decision {plan} {pub} {me} {name} busy={rs.busy} roomy />
{/snippet}
{#snippet whatNow()}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={status.tone === 'wait' ? watch.waiting : []}
		{phases}
		urgency={urgency({ tone: status.tone, busy: rs.busy, open: !!openTurn })}
		{action}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}
{#snippet beats()}
	{#if happen.beat}
		{#key happen.beat.id}
			<BeatView
				beat={happen.beat.beat}
				ms={happen.beat.ms}
				{me}
				{name}
				tumbling={happen.tumbling !== null}
			/>
		{/key}
	{/if}
{/snippet}
{#snippet myMat(placement: 'bottom' | 'side')}
	<MyMat
		{placement}
		{plan}
		{look}
		{pub}
		{priv}
		{me}
		mat={feeds.myMat}
		{name}
		avatar={avatar(me)}
		busy={rs.busy}
		rows={sideMode}
		prompt={placement === 'bottom' ? whatNow : undefined}
	/>
{/snippet}
{#snippet matSide()}
	{@render myMat('side')}
{/snippet}

<GameShell
	title="Driftwake"
	subtitle={practice ? 'Practice' : rs.code}
	tone="plate"
	theme={watch.theme}
	code={!practice}
	panels={[{ id: 'log', label: 'Log', icon: 'list' }]}
	{panel}
	reference={aid}
	{rules}
	{crest}
	{side}
	mine={sideMode ? matSide : undefined}
	mineClass="w-[16.5rem] xl:w-[21rem] 2xl:w-[23rem]"
	railClass={sideMode ? 'w-[14rem] xl:w-[17rem] 2xl:w-[18.5rem]' : 'w-96 xl:w-[24rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div
		class="flex min-h-0 flex-1 flex-col"
		style:--dw-surround={cssUrl(paint.surround(artRoot('driftwake', watch.art)))}
	>
		{#if !wide.current && pub && others.length}
			<Rivals variant="strip" {watch} seats={others} {mats} onship={look.openShip} />
		{/if}
		<!-- Painted deep-space star-chart surround: cards and Dispatch lie over it -->
		<Stage
			class="dw-table"
			news={feeds.news}
			prompt={sideMode ? whatNow : undefined}
			tray={sideMode && (plan.move || plan.shown || plan.composing) ? decisionTray : undefined}
			over={beats}
		>
			{#snippet children(room)}
				{#if pub}
					<TableBoard
						{plan}
						{look}
						{pub}
						{me}
						{name}
						rolling={happen.tumbling}
						bottom={room.bottom}
					/>
					<Bonus {pub} {me} bottom={room.bottom} />
				{/if}
				<FxLayer player={fx} contained />
			{/snippet}
		</Stage>
		{#if !sideMode}{@render myMat('bottom')}{/if}
	</div>
	{#if pub}<Sheets {look} {pub} {priv} {me} {name} />{/if}
	{#if ending && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule={pub?.mode === 'solo' ? 'Ten rounds alone' : `First to ${RULES.winPrestige} Prestige`}
			{home}
			{again}
		/>
	{/if}
</GameShell>

<style>
	/* Driftwake's painted star-chart surround (skins may override `--dw-space`). */
	:global(.dw-table) {
		background:
			radial-gradient(ellipse at center, rgb(12 18 32 / 0.14), rgb(8 12 22 / 0.56)),
			var(--dw-surround) center / 380px repeat;
		color: var(--on-plate);
	}
</style>
