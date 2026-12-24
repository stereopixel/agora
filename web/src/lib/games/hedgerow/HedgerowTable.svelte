<!--
	A Hedgerow table for one seat, on the shared frame (docs/ui-standard.md): your food, birds and
	studies in one panel down the side, the others in one row, and in the middle (`Centre`) what everyone
	shares over a reserve. The bar has a turn's four actions; a habitat's head uses it too, a bird of your
	hand is picked and then its space, a die, a card or a food is tapped.
	Everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { innerHeight, innerWidth } from 'svelte/reactivity/window';
	import type { TableProps } from '../registry.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import ReplayButton from '#lib/design/motion/ReplayButton.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import Stage from '#lib/design/table/Stage.svelte';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import {
		FOODS,
		type Action,
		type Food,
		type PrivateView,
		type PublicView,
		type Purse
	} from '#lib/engine/hedgerow.js';
	import { artRoot, cssUrl, provideArt } from '#lib/skins/art.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { useSounds } from '../sounds.svelte.js';
	import { useStory } from '../story.svelte.js';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import Answers from './Answers.svelte';
	import Asked from './Asked.svelte';
	import Overlays from './Overlays.svelte';
	import Centre from './Centre.svelte';
	import Actions from './Actions.svelte';
	import { bird, spotKey } from './data.js';
	import FoodRow from './FoodRow.svelte';
	import Hand from './Hand.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import { priceOf } from './marks.js';
	import { TWITCHER, matFor, myStats } from './mat.js';
	import { Moves } from './moves.svelte.js';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import Reference from './Reference.svelte';
	import { needOf, readyFirst } from './needs.js';
	import Rivals from './Rivals.svelte';
	import SidePanel from './SidePanel.svelte';
	import Side from './Side.svelte';
	import Studies from './Studies.svelte';
	import Surveys from './Surveys.svelte';
	import { duel } from './alone.js';
	import { useTold, type Shown } from './told.svelte.js';
	import { breakdownOf, trendOf } from './trend.js';
	import { Viewing } from './viewing.svelte.js';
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
	const root = $derived(artRoot('hedgerow', watch.art));
	provideArt(() => root);
	const { name, who, avatar } = watch;
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	let wide = $state(false);
	let tab = $state('hand');

	// ---- what just happened, told a move at a time; the table shows what the story has reached
	const story = useStory<Shown>({ game: 'hedgerow', motion: () => watch.motion });
	const { director } = story;
	const live = $derived<Shown>({ pub: watch.pub, priv: watch.priv, legal: watch.legal });
	const now = $derived(director.scene ?? live);
	const told = useTold({ watch, director, live: () => live, me: () => me, who, root: () => root });
	const telling = $derived(story.telling);
	const scene = $derived(told.scene);
	/** What is drawn: as far as the story has come. */
	const pub = $derived(told.pub ?? now.pub);
	const priv = $derived(now.priv);
	useSounds({ packs: ['hedgerow'], myTurn: () => !telling && now.legal.length > 0 });
	const moves = new Moves({
		pub: () => now.pub,
		priv: () => now.priv,
		legal: () => (telling || rs.busy ? [] : now.legal),
		me: () => me,
		play: (a) => watch.play(a)
	});
	const mine = $derived(moves.mine);
	/** Until what you keep is settled, the birds, foods and studies lie on the board (`Setup`). */
	const settling = $derived(pub?.phase === 'keeping' && !!priv?.offered.length);
	const whoAt = (seat: number) => (pub?.twitcher && seat === TWITCHER ? 'The Twitcher' : who(seat));
	// what you had started ends with the turn, or the part of it you were in
	const key = $derived(now.pub ? `${now.pub.phase}:${now.pub.current}:${now.pub.eventCount}` : '');
	$effect(() => {
		void key;
		untrack(() => moves.reset());
	});
	$effect(() => {
		if (!tutorial?.active) return;
		const { card, habitat, laid, kept, study, foods, dropped } = moves;
		untrack(() => tutorial.reportDraft({ card, habitat, laid, kept, study, foods, dropped }));
	});

	const over = $derived(pub?.phase === 'over');

	/** Whose reserve is on the board. */
	const view = new Viewing({
		pub: () => now.pub,
		me: () => me,
		mine: () => mine,
		told: () => (director.playing ? told.seat : null),
		telling: () => telling
	});
	// your move is made on your own reserve
	$effect(() => {
		if (moves.step || moves.card !== null || moves.choosing) view.opened = null;
	});
	const seen = $derived(view.seen);
	/** A bird opened to be read. */
	let reading = $state<number | null>(null);
	let surveysOpen = $state(false);
	let pileOpen = $state(false);

	/** Eggs you are laying, or paying with (below 0). */
	const eggs = $derived.by(() => {
		const out = new Map<string, number>();
		for (const s of moves.laid) out.set(spotKey(s), (out.get(spotKey(s)) ?? 0) + 1);
		if (moves.habitat)
			for (const s of moves.eggs) out.set(spotKey(s), (out.get(spotKey(s)) ?? 0) - 1);
		return out;
	});
	const litFoods = $derived(
		moves.keeping
			? new Set(FOODS)
			: moves.step?.type === 'lay'
				? new Set(moves.extraFoods)
				: moves.marks.foods
	);
	const paying = $derived.by(() => {
		if (moves.habitat) return moves.paying;
		if (!moves.extra) return null;
		return FOODS.map((f) => (f === moves.extra ? 1 : 0)) as Purse;
	});
	const onfood = (f: Food) => (moves.step?.type === 'lay' ? moves.setExtra(f) : moves.tapFood(f));
	const picked = $derived(moves.card === null ? moves.dropped : [moves.card]);
	const price = $derived(priceOf(moves.step));
	// a phone shows the tab where the answer lies
	$effect(() => {
		if (wide) return;
		const at = tutorial?.active ? tutorial.target : null;
		if (at?.startsWith('card:')) tab = 'hand';
		else if (at?.startsWith('study:') || at === 'studies') tab = 'studies';
		else if (at === 'surveys') tab = 'surveys';
	});
	$effect(() => {
		if (wide || !mine) return;
		if (
			moves.choosing ||
			price?.type === 'tuck' ||
			moves.step?.type === 'drop' ||
			moves.step?.type === 'more'
		)
			tab = 'hand';
	});

	const low = $derived(wide && (innerHeight.current ?? 900) <= 820);
	const mat = $derived(pub ? matFor(pub, me, root, told.totals?.[me]) : null);
	const sections = $derived.by((): FrameSection[] => {
		if (wide) return [{ id: 'side', label: 'Your side of the table', bare: true }];
		const secret = { id: 'studies', label: 'Studies', note: 'secret' };
		if (settling) return [{ ...secret, label: 'Field studies: keep one' }];
		return [{ id: 'hand', label: 'Your birds' }, secret, { id: 'surveys', label: 'Round goals' }];
	});
	/** Your hand, what you can play first; each other bird says what it still needs. */
	const need = $derived.by(() => {
		const p = now.pub?.players[me];
		return p ? (id: number) => needOf(bird(id), p) : undefined;
	});
	const hand = $derived(settling ? [] : need ? readyFirst(priv?.hand ?? [], need) : []);
	/** Your turn, nothing begun: the bar has its four actions. */
	const acts = $derived(
		mine &&
			!telling &&
			!view.looking &&
			now.pub?.phase === 'playing' &&
			!moves.step &&
			moves.card === null &&
			!moves.choosing
	);

	const ending = $derived.by(() => {
		const end = watch.ending(pub?.outcome ?? [], 'reported a card they did not hold');
		const you = end?.standings[0];
		return end && you && pub?.twitcher ? { ...end, ...duel(pub, you, paint.twitcher(root)) } : end;
	});
	const ctx = $derived<Ctx | null>(
		pub && {
			pub,
			legal: moves.legal,
			step: moves.step,
			kept: moves.kept.length,
			foods: moves.foods.length,
			study: moves.study !== null,
			bird: moves.picked,
			placed: moves.habitat !== null,
			choosing: moves.choosing,
			spends: moves.habitat ? moves.eggs.length : 0,
			laid: moves.laid.length,
			buys: moves.extraFoods.length > 0 && !moves.extra,
			toLay: moves.toLay,
			dropped: moves.dropped.length
		}
	);
	const status = $derived.by((): Status => {
		if (telling && director.step) return { text: director.step.title, tone: 'wait' };
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling the birds',
			revealing: 'Turning birds over',
			drawing: 'Drawing birds'
		});
		if (shared || !pub || !ctx) return shared ?? work('Setting up the table');
		if (over || pub.phase === 'scoring') return wait('Game over');
		if (view.looking)
			return wait(
				seen === TWITCHER && pub.twitcher ? 'What the Twitcher has' : `${name(seen)}’s reserve`
			);
		if (mine) return turn(headline(ctx));
		const others = list(watch.waiting.filter((s) => s !== me).map(name));
		return wait(others ? `Waiting for ${others}` : 'Waiting');
	});
	const hint = $derived.by(() => {
		// how a score came about is said once it is counted
		if (scene?.kind === 'score' && !scene.counted) return scene.how;
		if (scene?.kind === 'survey' && !scene.counted) return 'What everyone has of it';
		if (telling && director.step) return director.step.sub ?? '';
		if (director.step?.sub) return director.step.sub;
		if (director.note) return director.note;
		if (view.looking) return mine ? 'It’s your turn: go back to act.' : '';
		return ctx && mine && !over && (wide || !acts) ? hintFor(ctx) : '';
	});
	const news = useDiffNewsFeed({
		view: () => watch.pub,
		resetWhen: (prev, next) => next.eventCount < prev.eventCount,
		diff: (prev, next) => newsBetween(prev, next, { me, who })
	});
</script>

{#snippet panel(id: string)}<SidePanel {id} {watch} log={told.log} />{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<img
		src={paint.token('egg', root)}
		alt=""
		class="size-10 object-contain"
	/>{/snippet}

{#snippet head({ short }: { short: boolean })}
	{#if pub && mat}
		<div data-mat-seat={me} data-tut="my-mat">
			<YourCard
				seat={me}
				score={mat.score}
				scoreLabel="points"
				scoreTip={mat.scoreNote}
				stats={myStats(pub, me)}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				turn={mine}
				compact={short}
			/>
		</div>
	{/if}
{/snippet}

{#snippet food()}
	{#if pub}
		<FoodRow
			food={moves.keeping ? moves.keptFood : pub.players[me].food}
			lit={litFoods}
			on={moves.keeping ? moves.foods : []}
			{paying}
			{onfood}
		/>
	{/if}
{/snippet}

{#snippet you()}
	{#if mat && pub}
		<SeatTile
			{mat}
			name="You"
			avatar={avatar(me)}
			profile={watch.publicProfile(me)}
			you
			turn={mine}
			{over}
			compact
			points
			tut="my-mat"
			action="Show your reserve"
			onclick={view.back}
		/>
	{/if}
{/snippet}

{#snippet opponents({ wide: w, short }: { wide: boolean; short: boolean })}
	{#if pub}
		<Rivals
			{watch}
			{pub}
			{me}
			detail={w && !short && !low && (innerWidth.current ?? 1440) >= 1200}
			live={!telling}
			totals={told.totals}
			shown={seen === me ? null : seen}
			onshow={view.show}
		/>
	{/if}
{/snippet}

{#snippet birds()}
	<Hand
		{hand}
		waiting={settling}
		lit={moves.marks.hand}
		{picked}
		{wide}
		{me}
		{need}
		ontap={moves.tapHand}
		onread={(b) => (reading = b)}
	/>
{/snippet}
{#snippet studies()}
	<Studies
		studies={settling ? (priv?.offered ?? []) : (priv?.studies ?? [])}
		picked={moves.study}
		onpick={moves.keeping ? moves.pickStudy : undefined}
	/>
{/snippet}

{#snippet section(id: string)}
	{#if id === 'side'}
		<Side
			food={settling ? undefined : food}
			hand={birds}
			studies={settling ? undefined : studies}
			birds={hand.length}
			many={(priv?.studies.length ?? 0) > 1}
		/>
	{:else if id === 'hand'}
		{@render birds()}
	{:else if id === 'surveys'}
		<div class="low-goals">
			{@render allSurveys()}
			{#if pub?.discards.length}
				<PromptAction
					label="Discarded birds: {pub.discards.length}"
					quiet
					onclick={() => (pileOpen = true)}
				/>
			{/if}
		</div>
	{:else}
		{@render studies()}
	{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls {director} over={!!ending} yours={watch.legal.length > 0} brief={!wide} />
	{:else if view.looking}
		{#if mine}<PromptAction label="Back to yours" onclick={view.back} />{/if}
	{:else if acts && now.pub}
		<Actions {moves} player={now.pub.players[me]} {wide} />
	{:else if mine}
		<Answers {moves} {who} />
	{:else if wide && director.last && watch.motion && !director.playing}
		<ReplayButton {director} />
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!telling && !view.looking && status.tone === 'wait' ? watch.waiting : []}
		stacked={short}
		low
		slim={w && !short}
		urgency={telling ? undefined : urgency({ tone: status.tone, busy: rs.busy, open: false })}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet allSurveys()}
	{#if pub}<Surveys {pub} {me} {wide} onopen={() => (surveysOpen = true)} />{/if}
{/snippet}

{#snippet over_()}
	{#if pub}<Asked {moves} {pub} {priv} {wide} {settling} {food} goals={allSurveys} />{/if}
{/snippet}

{#snippet board()}
	<Stage class="hg-stage" {news} over={over_}>
		{#snippet children(room)}
			{#if pub && now.pub}
				<Centre
					{pub}
					live={now.pub}
					{seen}
					{me}
					{wide}
					motion={watch.motion > 0}
					pace={director.pace}
					bottom={room.bottom}
					{scene}
					{told}
					{moves}
					{eggs}
					who={whoAt}
					{name}
					{avatar}
					isBot={(s) => watch.isBot(s)}
					food={settling ? undefined : food}
					goals={wide ? allSurveys : undefined}
					onread={(b) => (reading = b)}
					onpile={() => (pileOpen = true)}
					onback={view.back}
				/>
			{/if}
		{/snippet}
	</Stage>
{/snippet}

<GameShell
	title="Hedgerow"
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
	<div class="hg-table" style:--ground={cssUrl(paint.ground(root))}>
		<TableFrame
			bind:wide
			bind:tab
			{opponents}
			{you}
			{head}
			{sections}
			{section}
			{board}
			{bar}
			roomy={(innerWidth.current ?? 1440) >= 1200}
		/>
	</div>
	{#if ending && !director.playing && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins; a tie goes to whoever has more food left"
			trend={pub ? trendOf(pub) : null}
			breakdown={pub ? breakdownOf(pub) : []}
			rowLabel="Points"
			breakdownLabel="where the points came from"
			{home}
			{again}
		/>
	{/if}
	<!-- on a reserve the board itself lights the row in use (`Reserve`) -->
	<MotionLayer {director} dim={scene?.kind !== 'reserve'} />
</GameShell>

<Overlays
	{pub}
	name={(s) => (s === me ? 'You' : name(s))}
	bind:reading
	bind:pile={pileOpen}
	bind:goals={surveysOpen}
/>

<style>
	.hg-table {
		display: contents;
	}
	:global(.hg-stage) {
		--table: var(--hg-table);
		border-radius: 1rem;
		background: var(--hg-table) var(--ground) center / 640px;
		color: var(--hg-ink);
	}
	.low-goals {
		display: grid;
		height: 100%;
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 0.3rem;
	}
	/* a phone: the four actions take the bar's whole width, under its words */
	.hg-table :global(.main:has(> .act > .actions:not(.wide))) {
		flex-direction: column;
		align-items: stretch;
		gap: 0.1rem;
	}
	.hg-table :global(.main:has(> .act > .actions:not(.wide)) .headline) {
		font-size: 1rem;
		line-height: 1.1;
	}
	/* the hand takes what height the side has left, so nothing in it scrolls */
	.hg-table :global(.wide:not(.short) .scroll) {
		overflow: visible;
	}
	.hg-table :global(.wide:not(.short) .scroll > section:has(.side)) {
		min-height: 0;
		flex: 1;
	}
	.hg-table :global(.sheet-body:has(> .hand)) {
		padding: 0;
	}
</style>
