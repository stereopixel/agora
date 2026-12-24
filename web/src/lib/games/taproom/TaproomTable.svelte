<!--
	A Taproom table for one seat, on the shared frame (docs/ui-standard.md): your purse and what it
	buys down the side, the others in one row, and in the middle your tavern, where every die goes.
	What you can pay for is lit where it is sold; a pressed thing is confirmed in the bar. Everything
	shown comes from the engine snapshot; the engine checks every move.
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
	import { compactLandscape } from '#lib/design/table/placement.svelte.js';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import Stage from '#lib/design/table/Stage.svelte';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { artVars } from '#lib/skins/art-vars.svelte.js';
	import { watchChange } from '../changes.svelte.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import Count from './Count.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import { matFor, myStats, pools, worthText } from './mat.js';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import { keeps } from './plan.js';
	import { Planner } from './planner.svelte.js';
	import Reference from './Reference.svelte';
	import Rivals from './Rivals.svelte';
	import Answers from './side/Answers.svelte';
	import GuestShop from './side/GuestShop.svelte';
	import Improve from './side/Improve.svelte';
	import StaffShop from './side/StaffShop.svelte';
	import SidePanel from './SidePanel.svelte';
	import { PACK, smallCues } from './sounds.js';
	import { endCue, settling, storyFor, type Scene } from './story.js';
	import Tavern from './tavern/Tavern.svelte';
	import { eveningTrack } from './track.js';
	import { breakdownOf, trendOf } from './trend.js';
	import { headline, hint as hintFor, type Ctx } from './words.js';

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
	}: TableProps<Action> = $props();
	const watch = new GameTable<PublicView, PrivateView, Action>(() => ({
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		skins
	}));
	provideArt(() => artRoot('taproom', watch.art));
	artVars(() => ({ 'tp-surround': paint.surround(artRoot('taproom', watch.art)) }));
	const { name, who, avatar } = watch;
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	let wide = $state(false);
	let tab = $state('staff');

	// ---- what just happened: told a step at a time; the table shows what the story has reached ----

	interface Shown {
		pub: PublicView | null;
		legal: Action[];
	}
	const story = useStory<Shown>({ game: 'taproom', motion: () => watch.motion });
	const director = story.director;
	const live = $derived<Shown>({ pub: watch.pub ?? null, legal: watch.legal });
	/** The last view with no draw half turned up: guests arrive all at once, not card by card. */
	let settled = $state.raw<Shown | null>(null);
	const drawing = $derived(settling(live.pub));
	const told = $derived(director.scene ?? (drawing && settled ? { ...settled, legal: [] } : live));
	const scene = $derived((director.boardPart?.data as Scene | undefined) ?? null);
	watchChange(
		(): PublicView | null => watch.pub ?? null,
		(prev, now) => {
			if (!now) return;
			const before = untrack(() => settled?.pub) ?? (settling(prev) ? null : prev);
			if (settling(now)) {
				if (!settled && before) settled = { pub: before, legal: [] };
				return;
			}
			settled = { pub: now, legal: [] };
			if (before && now.turn < before.turn) return director.skip();
			// what no story tells: the dice taken and put down, once the table shows them
			const small = smallCues(prev, now, me);
			if (small.length) director.whenShown(() => void sfx().playAll(small));
			const root = artRoot('taproom', watch.art);
			director.play(
				storyFor(before, now, { me, who, root }),
				untrack(() => live)
			);
			if (before && !before.outcome && now.outcome) {
				const won = now.outcome.find((o) => o.seat === me)?.rank === 1;
				director.whenShown(() => void sfx().playAll([endCue(won)]));
			}
		}
	);
	/** A scene holds the bar; your own moves leave its answers alone. */
	const telling = $derived(story.telling);

	const pub = $derived(told.pub);
	const plan = new Planner({
		pub: () => told.pub,
		legal: () => (telling ? [] : told.legal),
		me: () => me,
		busy: () => rs.busy,
		telling: () => director.playing,
		play: (a) => watch.play(a)
	});
	$effect(() => {
		if (!tutorial?.active) return;
		const inHand = { die: plan.die, aim: plan.aim, pick: plan.pick, staged: plan.staged };
		untrack(() => tutorial.reportDraft(inHand));
	});

	/** Whose tavern is on the board: yours, or one you tapped to look at. */
	let looking = $state<number | null>(null);
	const shown = $derived(looking ?? me);
	const look = (seat: number) => (looking = looking === seat ? null : seat);
	// a new phase, evening or draft round starts afresh: nothing in hand, your own tavern
	const key = $derived(pub ? `${pub.turn}:${pub.phase}:${pub.round}:${pub.serving === me}` : '');
	$effect(() => {
		void key;
		untrack(() => {
			plan.reset();
			looking = null;
		});
	});

	useSounds({ packs: [PACK], myTurn: () => plan.myMove });

	// ---- your side -------------------------------------------------------------------------------

	const mine = $derived(pub?.players[me] ?? null);
	const mat = $derived(pub ? matFor(pub, me) : null);
	const over = $derived(pub?.phase === 'over');
	const sections = $derived.by<FrameSection[]>(() => {
		if (!mine) return [];
		const serving = pub?.phase === 'serve' && pub.serving === me;
		const max = keeps(mine);
		const has = pools(pub!, me);
		const purse = (n: number, most: number) => ({
			note: `Have ${n}, keep ${most}`,
			warn: serving && n > most ? `${n}/${most}` : undefined
		});
		return [
			{
				id: 'staff',
				label: wide ? 'For Thalers' : 'Thalers',
				...purse(has.thalers, max.thalers)
			},
			{ id: 'guests', label: wide ? 'For Beer' : 'Beer', ...purse(has.beer, max.beer) },
			// the small tavern has no room for the prices on its tiles
			...(wide && !compactLandscape.current ? [] : [{ id: 'tiles', label: 'Improve' }])
		];
	});
	/** On a phone, the sheet opens where a tutorial step points. */
	$effect(() => {
		const at = tutorial?.target ?? '';
		if (wide) return;
		if (/^tavern:|^staff-shop/.test(at)) tab = 'staff';
		else if (/^guest:|^noble:|^guest-shop/.test(at)) tab = 'guests';
		else if (/^improve:/.test(at)) tab = 'tiles';
	});
	$effect(() => {
		if (!wide && pub?.phase === 'bonus' && pub.turn === 8) tab = 'tiles';
	});

	// ---- what to say -----------------------------------------------------------------------------

	/** The results are put away to look at the tavern as it ended. */
	let atTavern = $state(false);
	const ending = $derived(watch.ending(pub?.outcome ?? [], 'reported a card they did not hold'));
	const ctx = $derived<Ctx | null>(
		pub && {
			pub,
			me,
			legal: plan.legal,
			busy: rs.busy,
			myMove: plan.myMove,
			die: plan.die,
			aiming: plan.aim !== null,
			pick: plan.pick,
			staged: plan.staged,
			ways: plan.ways,
			collecting: plan.collecting,
			moving: plan.moving,
			others: list(watch.waiting.map(name)),
			name
		}
	);
	const mineToMove = $derived(plan.myMove || plan.collecting);
	const status = $derived.by((): Status => {
		if (looking !== null && !telling) return wait(`${name(looking)}'s tavern`);
		if (telling && director.step) return { text: director.step.title, tone: 'wait' };
		if (drawing) return work('The guests are arriving');
		const shared = plan.collecting
			? null
			: watch.activityStatus(!!pub, {
					setup: 'Setting up',
					shuffling: 'Shuffling decks',
					revealing: 'Turning cards over',
					drawing: 'Rolling the dice'
				});
		if (shared || !pub || !ctx) return shared ?? work('Setting up the table');
		if (over || pub.phase === 'scoring') return wait('Game over');
		if (mineToMove) return turn(headline(ctx));
		return wait(ctx.others ? `Waiting for ${ctx.others}` : 'Waiting');
	});
	const hint = $derived.by(() => {
		if (looking !== null && !telling) return 'Nothing here is yours to move.';
		if (telling && director.step) return director.step.sub ?? '';
		if (drawing) return '';
		// your own dice and buys say what they brought, over your next choice's hint
		if (director.step?.sub) return director.step.sub;
		if (director.note) return director.note;
		return ctx && !over ? hintFor(ctx) : '';
	});

	// ---- what this browser saw -------------------------------------------------------------------

	let log = $state.raw<{ id: number; text: string }[]>([]);
	let lastStory: unknown = null;
	$effect(() => {
		const story = director.last;
		if (!story || story === lastStory) return;
		lastStory = story;
		untrack(() => {
			const lines = story.steps.map((s) => (s.sub ? `${s.title}. ${s.sub}` : s.title));
			const from = log[0]?.id ?? 0;
			log = [...lines.map((text, i) => ({ id: from + i + 1, text })).reverse(), ...log].slice(
				0,
				120
			);
		});
	});
	const news = useDiffNewsFeed({
		view: () => watch.pub ?? null,
		resetWhen: (prev, next) => next.turn < prev.turn,
		diff: (prev, next) => newsBetween(prev, next, { who })
	});
</script>

{#snippet panel(id: string)}<SidePanel {id} {watch} {log} />{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference phase={pub?.phase} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<img src={paint.mug()} alt="" class="size-10 object-contain" />{/snippet}

{#snippet head({ short }: { short: boolean })}
	{#if pub && mat && mine}
		<div data-mat-seat={me} data-tut="my-mat">
			<YourCard
				seat={me}
				score={mat.score}
				scoreLabel={short ? 'points' : mat.scoreLabel}
				scoreTip={worthText(mine.worth)}
				stats={myStats(pub, me)}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				turn={mineToMove}
			/>
		</div>
	{/if}
{/snippet}

{#snippet you()}
	{#if pub && mat}
		<SeatTile
			{mat}
			name="You"
			avatar={avatar(me)}
			profile={watch.publicProfile(me)}
			you
			turn={mineToMove}
			{over}
			compact
			points
			tut="my-mat"
			action="Your tavern"
			onclick={() => (looking = null)}
		/>
	{/if}
{/snippet}

{#snippet opponents({ wide: w, short }: { wide: boolean; short: boolean })}
	{#if pub}
		<Rivals
			{watch}
			{pub}
			{me}
			detail={w && !short}
			live={!telling && !drawing}
			{shown}
			onlook={look}
		/>
	{/if}
{/snippet}

{#snippet section(id: string)}
	{#if pub}
		{#if id === 'staff'}<StaffShop {pub} {me} {plan} />{:else if id === 'guests'}<GuestShop
				{pub}
				{me}
				{plan}
			/>{:else}<Improve {pub} {me} {plan} />{/if}
	{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls
			{director}
			over={!!ending}
			yours={live.legal.length > 0}
			brief={!wide || compactLandscape.current}
		/>
	{:else if ending && atTavern}
		<PromptAction label="Back to the results" onclick={() => (atTavern = false)} />
	{:else if looking !== null}
		<PromptAction label="Back to yours" onclick={() => (looking = null)} />
	{:else}
		<div class="flex items-center gap-2">
			{#if wide && director.last && watch.motion && !director.playing && !plan.staged && !plan.ways}
				<ReplayButton {director} />
			{/if}
			{#if pub}<Answers
					{plan}
					{pub}
					{me}
					wide={wide && !compactLandscape.current}
					busy={rs.busy}
				/>{/if}
		</div>
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!telling && status.tone === 'wait' && looking === null ? watch.waiting : []}
		phases={pub ? eveningTrack(pub.phase) : []}
		stacked={short}
		slim={w && !short}
		urgency={telling
			? undefined
			: urgency({
					tone: status.tone,
					busy: rs.busy,
					open: (pub?.phase === 'plan' || pub?.phase === 'serve') && !plan.staged
				})}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet board()}
	<Stage class="tp-stage" {news}>
		{#snippet children(room)}
			{#if pub}
				<Tavern
					{pub}
					seat={shown}
					{me}
					{plan}
					{name}
					{scene}
					held={director.held}
					top={room.top}
					bottom={room.bottom}
				/>
				{#if scene?.kind === 'count'}<Count {scene} {who} />{/if}
			{/if}
		{/snippet}
	</Stage>
{/snippet}

<GameShell
	title="Taproom"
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
	{#if ending && !director.playing && !tutorial?.active && !atTavern}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins; a tie goes to the most Thalers and Beer kept"
			trend={pub ? trendOf(pub) : null}
			breakdown={pub ? breakdownOf(pub) : []}
			rowLabel="Cards"
			breakdownLabel="where the points came from"
			look={{ label: 'Look at the tavern', onclick: () => (atTavern = true) }}
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>

<style>
	/* the game's own setting: the painted walnut of the taproom */
	:global(.tp-stage) {
		background:
			radial-gradient(ellipse at center, transparent, rgb(0 0 0 / 0.35)),
			var(--art-tp-surround) center / 340px repeat;
		color: var(--ink);
	}
</style>
