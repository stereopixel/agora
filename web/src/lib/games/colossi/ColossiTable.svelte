<!--
	A Colossi table for one seat (docs/ui-standard.md): the others along the top, your
	city under them and your whole hand along the bottom. Tap a card, then say what it is for in the bar. Everything shown comes from the engine snapshot.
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
	import type { Action, PrivateView, PublicView } from '#lib/engine/colossi.js';
	import { artRoot, cssUrl, provideArt } from '#lib/skins/art.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn as yourTurn, wait, work, type Status } from '../watch.svelte.js';
	import NewAge from './NewAge.svelte';
	import BuildingCard from './BuildingCard.svelte';
	import { Choice } from './choice.svelte.js';
	import CitySheet from './CitySheet.svelte';
	import Clashes from './Clashes.svelte';
	import Count from './Count.svelte';
	import Deeds from './Deeds.svelte';
	import { beyond, board, cheapFrom, leftOf, passesLeft, rightOf, RULES } from './data.js';
	import Frame from './Frame.svelte';
	import Hand from './Hand.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Mark from './Mark.svelte';
	import MyCity from './MyCity.svelte';
	import Opponent from './Opponent.svelte';
	import Played from './Played.svelte';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import Reference from './Reference.svelte';
	import SidePanel from './SidePanel.svelte';
	import Sides from './Sides.svelte';
	import { headline, hint as hintFor, phaseText, type Ctx } from './status.js';
	import { Told } from './told.svelte.js';
	import { breakdownOf, trendOf } from './trend.js';
	import type { People } from './view.js';
	import Ways from './Ways.svelte';
	import { buildText } from './words.js';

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

	const live = $derived({ pub: watch.pub, priv: watch.priv, legal: watch.legal });
	const told = new Told({
		live: () => live,
		teller: () => ({ me, who }),
		motion: () => watch.motion
	});
	const director = told.director;
	const { playOf } = told;
	const pub = $derived(told.pub);
	const priv = $derived(told.priv);
	const scene = $derived(told.scene);
	const telling = $derived(told.telling);
	const ended = $derived(pub?.phase === 'over');

	// ---- your pick -------------------------------------------------------------------------------

	const choice = new Choice({
		priv: () => told.priv,
		legal: () => (telling || rs.busy ? [] : told.legal),
		play: (a) => watch.play(a)
	});
	const mine = $derived(choice.legal.length > 0);
	/** A card to pick: the bar holds what it can do. */
	const deciding = $derived(mine && pub?.phase === 'pick');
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
			price:
				choice.held?.building == null
					? ''
					: buildText(choice.held.building, choice.held.offer, choice.paying('build'), names)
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
</script>

{#snippet panel(_id: string)}<SidePanel log={told.log} />{/snippet}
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
		<Opponent
			{seat}
			{side}
			{people}
			shape={tight ? 'cell' : 'card'}
			city={pub.cities[seat]}
			play={playOf(seat)}
			cheap={cheapFrom(city, side)}
			flow={toLeft === (side === 'left') ? 'to' : 'from'}
			onopen={(s) => (looking = s)}
		/>
	{/if}
{/snippet}
{#snippet left({ tight }: { tight: boolean })}{@render neighbour(0, tight)}{/snippet}
{#snippet right({ tight }: { tight: boolean })}{@render neighbour(1, tight)}{/snippet}

{#snippet others({ tight }: { tight: boolean })}
	{#if pub}
		<div class="far" class:tight style:--n={far.length}>
			{#each far as seat (seat)}
				<Opponent
					{seat}
					side={null}
					{people}
					shape={tight ? 'chip' : 'card'}
					city={pub.cities[seat]}
					play={playOf(seat)}
					onopen={(s) => (looking = s)}
				/>
			{/each}
		</div>
	{/if}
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
			onraise={mine && choice.marks.deeds.has('raise') ? () => choice.do('raise') : undefined}
			oncard={(id) => (card = id)}
			onopen={() => (looking = me)}
		/>
	{/if}
{/snippet}

{#snippet hand({ tight }: { tight: boolean })}
	{@const play = playOf(me)}
	<Hand
		hand={told.hand}
		picked={choice.card}
		sent={choice.sent?.card ?? null}
		lit={choice.marks.hand}
		{tight}
		onpick={mine ? (c) => choice.tap(c) : undefined}
	/>
	{#if play && !tight}<Played {...play} shape="card" />{/if}
{/snippet}

{#snippet picked()}
	{#if choice.held?.building != null}
		<div class="big"><BuildingCard id={choice.held.building} offer={choice.held.offer} /></div>
	{/if}
{/snippet}
{#snippet ways()}<Ways {choice} {names} />{/snippet}

{#snippet over()}
	{#if scene?.kind === 'war' && pub}
		<Clashes clashes={scene.clashes} {me} seats={pub.seats} {who} {wide} />
	{:else if scene?.kind === 'age'}
		<NewAge age={scene.age} to={who(scene.to)} />
	{:else if choice.card === null}
		<div class="news"><NewsSlot {news} /></div>
	{/if}
{/snippet}
{#snippet count()}
	{#if scene?.kind === 'count' && pub}<Count {scene} {pub} {me} {who} />{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls {director} over={!!ending} yours={live.legal.length > 0} brief={!wide} />
	{:else if deciding && priv}
		<Deeds
			{choice}
			{priv}
			stage={stage && city ? city.stages + 1 : null}
			{sale}
			busy={rs.busy}
			tight={!wide}
		/>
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
		stacked={!w && !short}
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
			far={far.length}
			{left}
			{right}
			mine={mineCity}
			{hand}
			{picked}
			ways={deciding && choice.card !== null ? ways : undefined}
			sides={pub?.phase === 'sides'}
			docked={mine && choice.card !== null && told.hand.length > 3}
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
	.far {
		display: contents;
	}
	.far.tight {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.375rem;
	}
	.big {
		width: 10.5rem;
		height: min(100%, 15rem);
	}
	/* a phone on its side: wider, so all its words fit the height */
	@media (max-height: 540px) {
		.big {
			--card-window: 0.2rem;
			width: 16rem;
		}
	}
	.news {
		display: contents;
	}
	.close {
		width: min(19rem, 100%);
		margin-inline: auto;
	}
</style>
