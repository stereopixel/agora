<!--
	A Driftwake table for one seat, on the shared frame (docs/ui-standard.md): your hand, ship and
	objectives down the side, the others in one row, and in the middle one scene at a time: the
	contracts, the terms or the mission being flown, and the Armory. Tap a thing and the bar offers
	what you can do with it. Everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import ReplayButton from '#lib/design/motion/ReplayButton.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import { useStory } from '../story.svelte.js';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import Stage from '#lib/design/table/Stage.svelte';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { artVars } from '#lib/skins/art-vars.svelte.js';
	import { watchChange } from '../changes.svelte.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import Board from './board/Board.svelte';
	import Moment from './board/Moment.svelte';
	import type { Place } from './board/place.js';
	import { countedView } from './closing.js';
	import { RULES } from './data.js';
	import { endingOf } from './ending.js';
	import HowToPlay from './HowToPlay.svelte';
	import { Look } from './look/look.svelte.js';
	import PileSheet from './look/PileSheet.svelte';
	import ShipSheet from './look/ShipSheet.svelte';
	import { matFor, myStats, rivalMat } from './mat.js';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import Reference from './Reference.svelte';
	import Rivals from './Rivals.svelte';
	import Answers from './side/Answers.svelte';
	import Hand from './side/Hand.svelte';
	import Objectives from './side/Objectives.svelte';
	import Ship from './side/Ship.svelte';
	import SidePanel from './SidePanel.svelte';
	import { PACK } from './sounds.js';
	import { endCue, storyFor, type Scene } from './story.js';
	import { heldView } from './told.js';
	import { turnTrack } from './track.js';
	import { breakdownOf, trendOf } from './trend.js';
	import { Planner } from './turn/planner.svelte.js';
	import { rehearse as setUp, type Rehearsal } from './turn/rehearse.js';
	import { headline, hint as hintFor } from './words.js';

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
		/** For the design pages: a move in hand, or a sheet open, as the table opens. */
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
	artVars(() => ({ 'dw-surround': paint.surround(artRoot('driftwake', watch.art)) }));
	const { name, who, avatar } = watch;
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	let wide = $state(false);
	let tab = $state('hand');
	const look = new Look();

	// ---- what just happened: told a step at a time; the table shows what the story has reached ----

	interface Shown {
		pub: PublicView | null;
		priv: PrivateView | null;
		legal: Action[];
	}
	const story = useStory<Shown>({ game: 'driftwake', motion: () => watch.motion });
	const director = story.director;
	const live = $derived<Shown>({
		pub: watch.pub ?? null,
		priv: watch.priv ?? null,
		legal: watch.legal
	});
	const told = $derived(director.scene ?? live);
	const scene = $derived((director.boardPart?.data as Scene | undefined) ?? null);
	watchChange(
		(): PublicView | null => watch.pub ?? null,
		(prev, now) => {
			if (!now) return;
			if (prev && now.seq < prev.seq) return director.skip();
			director.play(
				storyFor(prev, now, {
					me,
					who,
					root: artRoot('driftwake', watch.art),
					small: !untrack(() => wide)
				}),
				untrack(() => live)
			);
			if (prev && !prev.outcome && now.outcome) {
				const rank = now.outcome.find((o) => o.seat === me)?.rank;
				director.whenShown(() => void sfx().playAll([endCue(rank)]));
			}
		}
	);
	/** A scene holds the bar; your own moves leave its answers alone. */
	const telling = $derived(story.telling);

	/** The rules' view, and the same with what the story has yet to tell held back: what is drawn. */
	const pub = $derived(told.pub);
	const counted = $derived(scene?.kind === 'count' ? scene : null);
	const view = $derived(pub && countedView(heldView(pub, director.held), counted));
	const plan = new Planner({
		pub: () => told.pub,
		priv: () => told.priv,
		legal: () => (telling ? [] : told.legal),
		me: () => me,
		busy: () => rs.busy,
		name: (s) => name(s),
		play: (a) => watch.play(a)
	});
	$effect(() => {
		if (!tutorial?.active) return;
		const s = plan.subject;
		const draft = {
			hasDraft: !!plan.draft,
			draftType: plan.draft?.action.type ?? null,
			pickedContract: s?.kind === 'contract' ? s.slot : null,
			pickedArmory: s?.kind === 'part' ? s.slot : null,
			pickedCrew: s?.kind === 'crew' ? s.card : null,
			pickedCard: plan.picked.card,
			chooserOpen: !!plan.shown,
			shares: plan.terms.shares
		};
		untrack(() => tutorial.reportDraft(draft));
	});
	let rehearsed = false;
	$effect(() => {
		if (rehearsed || !rehearse || !pub || !plan.myMove) return;
		rehearsed = true;
		untrack(() => setUp(rehearse, { plan, look, legal: watch.legal, me }));
	});

	useSounds({ packs: [PACK], myTurn: () => plan.myMove });

	// ---- your side -------------------------------------------------------------------------------

	const mine = $derived(view?.players[me] ?? null);
	const mat = $derived(view ? matFor(view, me) : null);
	const over = $derived(pub?.phase === 'over');
	/** Your cards are what you act with now. */
	const playing = $derived(plan.legal.some((a) => a.type === 'play'));
	const sections = $derived.by<FrameSection[]>(() => {
		if (!mine) return [];
		const usable = mine.shipParts.filter((id) => plan.usable(id)).length;
		return [
			{ id: 'hand', label: 'Hand', note: `${mine.hand} cards, draw up to ${mine.handLimit}` },
			{ id: 'ship', label: 'Ship', count: wide ? 0 : usable, note: usable ? 'Ready to use' : '' },
			{ id: 'goals', label: 'Objectives', note: '1 Prestige each' }
		];
	});
	/** On a phone, the sheet opens where a tutorial step points. */
	$effect(() => {
		const at = tutorial?.target ?? '';
		if (wide) return;
		if (/^card-|^my-hand/.test(at)) tab = 'hand';
		else if (at === 'my-ship') tab = 'ship';
		else if (at === 'my-objectives') tab = 'goals';
	});
	/** The scene a tutorial step points into. */
	const pointed = $derived.by((): Place | null => {
		const at = tutorial?.active ? (tutorial.target ?? '') : '';
		if (/^(dispatch|contract-\d)/.test(at)) return 'contracts';
		if (/^(armory|crew-)/.test(at)) return 'armory';
		if (/^(contract-now|terms|lane-)/.test(at)) return 'mission';
		return null;
	});

	// ---- what to say -----------------------------------------------------------------------------

	/** The results are put away to look at the table as it ended. */
	let atTable = $state(false);
	const ending = $derived.by(() => {
		const e = watch.ending(pub?.outcome ?? [], 'made a promise about hidden cards that was false');
		return pub ? endingOf(e, pub, name) : e;
	});
	const status = $derived.by((): Status => {
		if (telling && director.step) return { text: director.step.title, tone: 'wait' };
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling decks',
			revealing: 'Turning cards over',
			drawing: 'Drawing cards'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (over) return wait('Game over');
		if (plan.move) return turn(plan.move.title);
		if (plan.about) return turn(plan.about.title);
		if (plan.shown) return turn(plan.shown.title);
		if (plan.myMove) return turn(headline(pub, me));
		const others = list(watch.waiting.map(name));
		return wait(others ? `Waiting for ${others}` : 'Waiting');
	});
	const hint = $derived.by(() => {
		if (telling && director.step) return director.step.sub ?? '';
		if (over || !pub) return '';
		if (plan.move) return plan.move.lines.join(' ');
		if (plan.about) return plan.about.sub ?? '';
		if (plan.shown) return plan.shown.sub ?? '';
		if (director.step?.sub) return director.step.sub;
		if (director.note) return director.note;
		return hintFor({ pub, me, myMove: plan.myMove, legal: plan.legal, name });
	});
	const news = useDiffNewsFeed({
		view: () => watch.pub ?? null,
		resetWhen: (prev, next) => next.turn < prev.turn,
		diff: (prev, next) => newsBetween(prev, next, who)
	});
	const seatOf = (s: number) => ({
		name: s === me ? 'You' : name(s),
		avatar: avatar(s) ?? null,
		bot: watch.isBot(s)
	});
</script>

{#snippet panel(id: string)}<SidePanel {id} {watch} pub={view} {me} />{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference phase={pub?.phase} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<img src={paint.shipPawn(me)} alt="" class="size-10 object-contain" />{/snippet}

{#snippet head({ short }: { short: boolean })}
	{#if view && mat}
		<div data-mat-seat={me} data-tut="my-mat">
			<YourCard
				seat={me}
				score={mat.score}
				goal={mat.goal}
				scoreLabel={mat.scoreLabel ?? (short ? undefined : 'Prestige')}
				scoreTip={mat.scoreNote}
				stats={myStats(view, me)}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				turn={plan.myMove}
				onshow={() => look.openShip(me)}
			/>
		</div>
	{/if}
{/snippet}

{#snippet you()}
	{#if view && mat}
		<SeatTile
			mat={rivalMat(view, me)}
			name="You"
			avatar={avatar(me)}
			profile={watch.publicProfile(me)}
			you
			turn={plan.myMove}
			{over}
			compact
			points
			tut="my-mat"
			action="Your ship"
			onclick={() => look.openShip(me)}
		/>
	{/if}
{/snippet}

{#snippet opponents({ wide: w, short }: { wide: boolean; short: boolean })}
	{#if view}
		<Rivals {watch} pub={view} {me} detail={w && !short} live={!telling} onopen={look.openShip} />
	{/if}
{/snippet}

{#snippet section(id: string)}
	{#if mine}
		{#if id === 'hand'}<Hand priv={told.priv} {plan} {playing} />
		{:else if id === 'ship'}<Ship {mine} {plan} />
		{:else}<Objectives priv={told.priv} {mine} />{/if}
	{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls {director} over={!!ending} yours={live.legal.length > 0} brief={!wide} />
	{:else if ending && atTable}
		<PromptAction label="Back to the results" onclick={() => (atTable = false)} />
	{:else}
		<div class="flex items-center gap-2">
			{#if wide && director.last && watch.motion && !director.playing && !plan.draft && !plan.subject}
				<ReplayButton {director} />
			{/if}
			<Answers {plan} busy={rs.busy} {wide} />
		</div>
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!telling && status.tone === 'wait' ? watch.waiting : []}
		phases={pub && w ? turnTrack(pub.phase) : []}
		stacked={short || !w}
		slim={w && !short}
		urgency={telling
			? undefined
			: urgency({
					tone: status.tone,
					busy: rs.busy,
					open: (pub?.phase === 'planning' || pub?.phase === 'buying') && !plan.draft
				})}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet board()}
	<Stage class="dw-stage" {news}>
		{#snippet children(room)}
			{#if view}
				<Board
					pub={view}
					{me}
					{plan}
					busy={rs.busy}
					{wide}
					seat={seatOf}
					onpiles={() => look.openPile(me)}
					at={pointed}
					result={scene?.kind === 'result' ? scene : null}
					top={room.top}
					bottom={room.bottom}
				/>
				{#if scene && scene.kind !== 'result'}
					{#key counted ? 'count' : scene}
						<Moment {scene} pace={director.pace} {who} {me} seat={seatOf} />
					{/key}
				{/if}
			{/if}
		{/snippet}
	</Stage>
{/snippet}

<GameShell
	title="Driftwake"
	subtitle={practice ? 'Practice' : rs.code}
	theme={watch.theme}
	code={!practice}
	panels={[{ id: 'log', label: 'Log', icon: 'list' }]}
	{panel}
	{reference}
	{rules}
	{crest}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<TableFrame
		bind:wide
		bind:tab
		roomy
		{opponents}
		{you}
		{head}
		{sections}
		{section}
		{board}
		{bar}
	/>
	{#if view}
		<ShipSheet bind:seat={look.ship} {watch} pub={view} {me} ondiscards={look.openPile} />
		<PileSheet bind:tab={look.pile} pub={view} {me} {name} />
	{/if}
	{#if ending && pub && !director.playing && !tutorial?.active && !atTable}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule={pub.mode === 'solo'
				? `${RULES.soloRounds} rounds: Prestige ×10, plus Credits and what your ship cost`
				: `First to ${RULES.winPrestige} Prestige; a tie goes to the higher net worth`}
			trend={trendOf(pub)}
			breakdown={breakdownOf(pub)}
			rowLabel="Prestige from"
			breakdownLabel="where the Prestige came from"
			look={{ label: 'Look at the table', onclick: () => (atTable = true) }}
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>

<style>
	/* the game's own setting: the painted star chart */
	:global(.dw-stage) {
		background: var(--art-dw-surround) center / 420px repeat;
	}
</style>
