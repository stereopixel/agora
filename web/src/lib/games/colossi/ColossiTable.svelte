<!--
	A Colossi table for one seat (docs/ui-standard.md): your city between your two neighbours', the
	others along the top, and your whole hand along the bottom with what a card can do beside it. Tap a
	card, then say what it is for: the bar only talks. Everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import ReplayButton from '#lib/design/motion/ReplayButton.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import NewsSlot from '#lib/design/table/NewsSlot.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import type { Action, Held, PrivateView, PublicView } from '#lib/engine/colossi.js';
	import { artRoot, cssUrl, provideArt } from '#lib/skins/art.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { watchChange } from '../changes.svelte.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { useStory } from '../story.svelte.js';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn as yourTurn, wait, work, type Status } from '../watch.svelte.js';
	import NewAge from './NewAge.svelte';
	import BuildingCard from './BuildingCard.svelte';
	import { Choice } from './choice.svelte.js';
	import CitySheet from './CitySheet.svelte';
	import Clashes from './Clashes.svelte';
	import Count from './Count.svelte';
	import { beyond, board, cheapFrom, leftOf, passesLeft, rightOf, RULES } from './data.js';
	import Frame from './Frame.svelte';
	import Hand from './Hand.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Mark from './Mark.svelte';
	import MyCity from './MyCity.svelte';
	import Neighbour from './Neighbour.svelte';
	import Others from './Others.svelte';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import Reference from './Reference.svelte';
	import SidePanel from './SidePanel.svelte';
	import Sides from './Sides.svelte';
	import { headline, hint as hintFor, phaseText, type Ctx } from './status.js';
	import { endCue, linesFor, storyFor, type HeldCities, type Scene } from './story.js';
	import { breakdownOf, trendOf } from './trend.js';
	import Turn from './Turn.svelte';
	import type { People } from './view.js';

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
	const root = $derived(artRoot('colossi', watch.art));
	provideArt(() => root);
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	const who = (s: number) => (s === me ? 'You' : watch.name(s));
	let wide = $state(false);

	// ---- what just happened: the table shows what the story has reached --------------------------

	interface Shown {
		pub: PublicView | null;
		priv: PrivateView | null;
		legal: Action[];
		/** Your hand before this update: it stays till everyone's cards have been seen. */
		before: Held[];
	}
	const story = useStory<Shown>({ game: 'colossi', motion: () => watch.motion });
	const director = story.director;
	const live = $derived<Shown>({
		pub: watch.pub,
		priv: watch.priv,
		legal: watch.legal,
		before: []
	});
	const told = $derived(director.scene ?? live);
	const telling = $derived(story.telling);
	const scene = $derived((director.boardPart?.data as Scene | undefined) ?? null);
	let held: Held[] = [];
	watchChange(
		() => watch.pub,
		(prev, now) => {
			if (!now) return;
			if (prev && now.events.length < prev.events.length) return director.skip();
			const teller = { me, who };
			const before = held;
			director.play(
				storyFor(prev, now, teller),
				untrack(() => ({ ...live, before }))
			);
			note(linesFor(prev, now, teller));
			if (prev && !prev.outcome && now.outcome) {
				const won = now.outcome.find((o) => o.seat === me)?.rank === 1;
				director.whenShown(() => void sfx().playAll([endCue(won)]));
			}
		}
	);
	$effect(() => {
		held = watch.priv?.hand ?? [];
	});
	/** The table as the story has it: a pick's cities, then a conflict's, wait for their step. */
	const pub = $derived.by(() => {
		const cities = (director.held.get('picks') ?? director.held.get('war')) as
			HeldCities | undefined;
		return cities && told.pub ? { ...told.pub, cities } : told.pub;
	});
	const priv = $derived(told.priv);
	const shownHand = $derived(director.held.has('picks') ? told.before : (priv?.hand ?? []));
	const picks = $derived(scene?.kind === 'picks' ? scene : null);
	const playOf = (s: number) => {
		const play = picks?.plays.find((p) => p.seat === s);
		return play && picks ? { play, age: picks.age } : null;
	};
	const ended = $derived(pub?.phase === 'over');

	// ---- your pick -------------------------------------------------------------------------------

	const choice = new Choice({
		priv: () => told.priv,
		legal: () => (telling || rs.busy ? [] : told.legal),
		play: (a) => watch.play(a)
	});
	const mine = $derived(choice.legal.length > 0);
	const key = $derived(pub ? `${pub.phase}:${pub.age}:${pub.pick}` : '');
	$effect(() => {
		void key;
		untrack(() => choice.reset());
	});
	$effect(() => {
		if (!tutorial?.active) return;
		const { card, way } = choice;
		untrack(() => tutorial.reportDraft({ card, way: { ...way } }));
	});
	const news = useDiffNewsFeed({
		view: () => watch.pub,
		resetWhen: (prev, next) => next.events.length < prev.events.length,
		diff: (prev, next) => newsBetween(prev, next, { me, who })
	});
	useSounds({ packs: ['colossi'], myTurn: () => mine });

	// ---- who sits where --------------------------------------------------------------------------

	const people: People = {
		name: watch.name,
		avatar: watch.avatar,
		profile: watch.publicProfile,
		bot: watch.isBot,
		online: watch.online,
		thinking: (s) => !telling && !ended && watch.waiting.includes(s)
	};
	const near = $derived(
		pub &&
			([
				['left', leftOf(me, pub.seats)],
				['right', rightOf(me, pub.seats)]
			] as const)
	);
	const far = $derived(pub ? beyond(me, pub.seats) : []);
	const toLeft = $derived(passesLeft(pub?.age || 1));
	const names = $derived(
		near ? { left: watch.name(near[0][1]), right: watch.name(near[1][1]) } : { left: '', right: '' }
	);
	const city = $derived(pub?.cities[me] ?? null);
	const stage = $derived(city ? (board(city)[city.stages] ?? null) : null);
	const sale = $derived(
		RULES.sale +
			(city &&
			board(city)
				.slice(0, city.stages)
				.some((s) => s.effects.some((e) => e.type === 'power' && e.power === 'shrewd'))
				? 2
				: 0)
	);
	/** A city, or a card, looked at closely. */
	let looking = $state<number | null>(null);
	let card = $state<number | null>(null);

	// ---- what to say -----------------------------------------------------------------------------

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'played a card they did not hold'));
	const ctx = $derived<Ctx | null>(
		pub && {
			pub,
			mine,
			picked: choice.card !== null,
			sent: choice.sent?.deed ?? null,
			next: toLeft ? names.left : names.right,
			sale
		}
	);
	const status = $derived.by((): Status => {
		if (telling && director.step) return { text: director.step.title, tone: 'wait' };
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling the cards',
			revealing: 'Showing the picks',
			drawing: 'Dealing the hands'
		});
		if (shared || !pub || !ctx) return shared ?? work('Setting up the table');
		if (ended) return wait('Game over');
		if (mine) return yourTurn(headline(ctx));
		const waiting = watch.waiting.filter((s) => s !== me);
		if (!waiting.length) return wait(headline(ctx));
		return wait(
			waiting.length > 2
				? `Waiting for ${waiting.length} players`
				: `Waiting for ${list(waiting.map(watch.name))}`
		);
	});
	const hint = $derived.by(() => {
		if (telling && director.step) return director.step.sub ?? '';
		if (director.note) return director.note;
		return ctx && !ended ? hintFor(ctx) : '';
	});

	// ---- what this browser saw -------------------------------------------------------------------

	let log = $state.raw<{ id: number; text: string }[]>([]);
	function note(lines: string[]) {
		const from = (log[0]?.id ?? 0) + 1;
		log = [...lines.map((text, i) => ({ id: from + i, text })).reverse(), ...log].slice(0, 200);
	}
</script>

{#snippet panel(_id: string)}<SidePanel {log} />{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<Mark of="stage" size={40} label="" />{/snippet}
{#snippet phase()}
	{#if pub}<b class="phase">{phaseText(pub, !wide)}</b>{/if}
{/snippet}

{#snippet neighbour(at: 0 | 1, tight: boolean)}
	{#if pub && city && near}
		{@const [side, seat] = near[at]}
		<Neighbour
			{seat}
			{side}
			{people}
			{tight}
			city={pub.cities[seat]}
			play={playOf(seat)}
			cheap={cheapFrom(city, side)}
			flow={toLeft === (side === 'left') ? 'to' : 'from'}
			onopen={(s) => (looking = s)}
			oncard={(id) => (card = id)}
		/>
	{/if}
{/snippet}
{#snippet left({ tight }: { tight: boolean })}{@render neighbour(0, tight)}{/snippet}
{#snippet right({ tight }: { tight: boolean })}{@render neighbour(1, tight)}{/snippet}

{#snippet others({ tight }: { tight: boolean })}
	{#if pub}<Others {pub} seats={far} {people} {tight} {picks} onopen={(s) => (looking = s)} />{/if}
{/snippet}

{#snippet mineCity({ tight }: { tight: boolean })}
	{#if pub?.phase === 'sides' && city}
		<Sides {city} seat={me} {tight} chosen={null} onpick={mine ? choice.side : undefined} />
	{:else if city}
		<MyCity
			seat={me}
			{city}
			avatar={watch.avatar(me)}
			{tight}
			play={playOf(me)}
			oncard={(id) => (card = id)}
			onopen={() => (looking = me)}
		/>
	{/if}
{/snippet}

{#snippet hand({ tight }: { tight: boolean })}
	<Hand
		hand={shownHand}
		picked={choice.card}
		sent={choice.sent?.card ?? null}
		lit={choice.marks.hand}
		{tight}
		onpick={mine ? (c) => choice.tap(c) : undefined}
	/>
{/snippet}

{#snippet turn({ wide: beside }: { wide: boolean })}
	{#if priv && mine && pub?.phase === 'pick' && choice.card !== null}
		<div class="act" class:dock={!beside}>
			{#if !beside && choice.held?.building != null}
				<div class="big"><BuildingCard id={choice.held.building} offer={choice.held.offer} /></div>
			{/if}
			<Turn
				{choice}
				{priv}
				{stage}
				stageNo={(city?.stages ?? 0) + 1}
				{sale}
				{names}
				busy={rs.busy}
				{beside}
			/>
		</div>
	{:else if beside}<div class="news"><NewsSlot {news} /></div>{/if}
{/snippet}

{#snippet over()}
	{#if scene?.kind === 'war' && pub}
		<Clashes clashes={scene.clashes} {me} seats={pub.seats} {who} {wide} />
	{:else if scene?.kind === 'age'}
		<NewAge age={scene.age} to={who(scene.to)} />
	{:else if !wide && choice.card === null}
		<NewsSlot {news} />
	{/if}
{/snippet}
{#snippet count()}
	{#if scene?.kind === 'count' && pub}<Count {scene} {pub} {me} {who} />{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls {director} over={!!ending} yours={live.legal.length > 0} brief={!wide} />
	{:else if wide && director.last?.steps.length && watch.motion && !director.playing}
		<ReplayButton {director} />
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!telling && status.tone === 'wait' ? watch.waiting : []}
		low
		slim={w && !short}
		urgency={telling ? undefined : urgency({ tone: status.tone, busy: rs.busy, open: false })}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

<GameShell
	title="Colossi"
	subtitle={practice ? 'Practice' : rs.code}
	theme={watch.theme}
	code={!practice}
	panels={[{ id: 'log', label: 'Log', icon: 'list' }]}
	{panel}
	{reference}
	{rules}
	{crest}
	{phase}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div
		class="ground"
		style:--light={cssUrl(paint.ground(false, root))}
		style:--dark={cssUrl(paint.ground(true, root))}
	>
		<Frame
			bind:wide
			others={far.length ? others : undefined}
			{left}
			{right}
			mine={mineCity}
			{hand}
			{turn}
			sides={pub?.phase === 'sides'}
			docked={mine && choice.card !== null}
			full={scene?.kind === 'count' ? count : undefined}
			{over}
			{bar}
		/>
	</div>
	{#if ending && !director.playing && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins; a tie goes to the bigger treasury"
			trend={pub ? trendOf(pub) : null}
			breakdown={pub ? breakdownOf(pub) : []}
			rowLabel="Points"
			breakdownLabel="where the points came from"
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>

<CitySheet
	seat={looking}
	city={looking === null ? null : (pub?.cities[looking] ?? null)}
	name={looking === null ? '' : watch.name(looking)}
	onclose={() => (looking = null)}
/>
<Sheet
	open={card !== null}
	title={card === null ? '' : RULES.buildings[card].name}
	onclose={() => (card = null)}
>
	{#if card !== null}<div class="close"><BuildingCard id={card} /></div>{/if}
</Sheet>

<style>
	.ground {
		--ground: var(--light);
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .ground {
			--ground: var(--dark);
		}
	}
	:global(:root[data-theme='dark']) .ground {
		--ground: var(--dark);
	}
	.phase {
		font: 750 0.95rem/1.2 var(--font-brand);
		text-align: center;
	}
	.act {
		height: 100%;
		min-width: 0;
	}
	/* six other players, a line each: the kept news takes all the room beside the hand */
	.news {
		position: relative;
		height: 100%;
		container: news / inline-size;
	}
	.news :global(.news-slot) {
		top: 0;
		bottom: 0;
	}
	.news :global(.news-slot .news) {
		height: 100%;
	}
	.news :global(.news-slot li) {
		width: 100%;
	}
	@container news (max-width: 18.5rem) {
		.news :global(.news-slot .news) {
			flex-direction: column;
			padding: 0.4rem;
		}
		.news :global(.news-slot .text) {
			align-self: stretch;
		}
		.news :global(.news-slot .lines) {
			gap: 0.1rem;
			font-size: 0.72rem;
		}
		.news :global(.news-slot .glyph) {
			display: none;
		}
		.news :global(.news-slot .side) {
			flex-direction: row;
		}
		.news :global(.news-slot .side button) {
			min-width: 0;
			flex: 1;
			padding-inline: 0.3rem;
		}
	}
	.act.dock {
		display: grid;
		grid-template-columns: 9.5rem minmax(0, 1fr);
		gap: 0.6rem;
	}
	.close {
		width: min(19rem, 100%);
		margin-inline: auto;
	}
</style>
