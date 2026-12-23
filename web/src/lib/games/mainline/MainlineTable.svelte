<!--
	A Mainline table for one seat, on the shared frame (docs/ui-standard.md): your cards and tickets
	down the side, the others in one row, the map in the middle and the cards to take at its right edge.
	You take a card by tapping it; to build you press Build (or just tap a route) and only then do the
	routes you can pay for light up. Everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import { innerWidth } from 'svelte/reactivity/window';
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import ReplayButton from '#lib/design/motion/ReplayButton.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import { IDENTITY } from '#lib/design/table/pan-zoom.js';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/mainline.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { watchChange } from '../changes.svelte.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import type { View } from '../fit.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { useStory } from '../story.svelte.js';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import Board from './Board.svelte';
	import { BOUNDS, focusOf, openingView, wholeMap } from './camera.js';
	import ChooseTickets from './ChooseTickets.svelte';
	import { city, routeName, routePoints, RULES } from './data.js';
	import DigShow from './DigShow.svelte';
	import Hand from './Hand.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import { matFor, myStats } from './mat.js';
	import { room } from './room.svelte.js';
	import { lineTrail, ticketTrail } from './trail.js';
	import { Moves } from './moves.svelte.js';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import { barred as barredFor, needFor, tunnelRisk } from './need.js';
	import NeedDock from './NeedDock.svelte';
	import PayDock from './PayDock.svelte';
	import Races from './Races.svelte';
	import Reference from './Reference.svelte';
	import Rivals from './Rivals.svelte';
	import Turn from './Turn.svelte';
	import ScoreTold from './ScoreTold.svelte';
	import Scored, { type Lit } from './Scored.svelte';
	import SidePanel from './SidePanel.svelte';
	import { endCue, storyFor, type Scene } from './story.js';
	import Tickets from './Tickets.svelte';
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
	const root = $derived(artRoot('mainline', watch.art));
	provideArt(() => root);
	const { name, who, avatar } = watch;
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	let wide = $state(false);
	let tab = $state('cards');
	/** Room for a panel on the sea, and for every figure of four rivals. */
	const roomy = $derived(wide && (innerWidth.current ?? 1440) >= 1200);

	// ---- what just happened: told a move at a time; the table shows what the story has reached ----

	interface Shown {
		pub: PublicView | null;
		priv: PrivateView | null;
		legal: Action[];
	}
	const story = useStory<Shown>({ game: 'mainline', motion: () => watch.motion });
	const director = story.director;
	const live = $derived<Shown>({ pub: watch.pub, priv: watch.priv, legal: watch.legal });
	const told = $derived(director.scene ?? live);
	const telling = $derived(story.telling);
	const scene = $derived((director.boardPart?.data as Scene | undefined) ?? null);
	const counted = $derived(scene?.kind === 'score' ? scene : null);
	watchChange(
		() => watch.pub,
		(prev, now) => {
			if (!now) return;
			if (prev && now.eventCount < prev.eventCount) return director.skip();
			director.play(
				storyFor(prev, now, { me, who, root }),
				untrack(() => live)
			);
			if (prev && !prev.outcome && now.outcome) {
				const won = now.outcome.find((o) => o.seat === me)?.rank === 1;
				director.whenShown(() => void sfx().playAll([endCue(won)]));
			}
		}
	);

	const pub = $derived(told.pub);
	const priv = $derived(told.priv);
	const moves = new Moves({
		pub: () => told.pub,
		priv: () => told.priv,
		legal: () => (telling || rs.busy ? [] : told.legal),
		me: () => me,
		play: (a) => watch.play(a)
	});
	const mine = $derived(moves.legal.length > 0);
	// what you had started ends with the turn, or the part of it you were in
	const key = $derived(pub ? `${pub.phase}:${pub.current}:${pub.drawn}:${pub.eventCount}` : '');
	$effect(() => {
		void key;
		untrack(() => moves.reset());
	});
	$effect(() => {
		if (!tutorial?.active) return;
		const { mode, route, city, kept } = moves;
		untrack(() => tutorial.reportDraft({ mode, route, city, kept }));
	});
	useSounds({ packs: ['mainline'], myTurn: () => mine });

	const over = $derived(pub?.phase === 'over');

	// ---- the map ---------------------------------------------------------------------------------

	/** The results are put away to look at the map as it ended, with what everything scored. */
	let atMap = $state(false);
	const ended = $derived(atMap && !telling && !!pub?.finals.length);
	let lit = $state<Lit>(null);
	function lookBack() {
		atMap = true;
		line = lit = null;
		// the winner's score first
		shown = pub?.outcome?.find((o) => o.rank === 1)?.seat ?? me;
	}
	const only = $derived.by(() => {
		if (!pub) return null;
		if (ended) return trail?.routes ?? null;
		return line === null ? null : pub.players[line].line;
	});
	/** What earned the score picked from the list after the game. */
	const trail = $derived.by(() => {
		if (!pub || !ended || !lit || shown === null) return null;
		return lit === 'line'
			? lineTrail(pub.players[shown].line)
			: ticketTrail(pub, shown, lit.ticket);
	});

	/** The seat whose railway is lit. */
	let shown = $state<number | null>(null);
	const show = (seat: number) => {
		line = null;
		shown = shown === seat ? null : seat;
	};
	/** The seat whose longest line is lit. */
	let line = $state<number | null>(null);
	const showLine = (seat: number) => {
		shown = null;
		line = line === seat ? null : seat;
	};
	let pointed = $state<number | null>(null);
	let pinned = $state<number | null>(null);
	const litTickets = $derived.by(() => {
		if (telling) return [];
		// joined ones are drawn along their trains instead
		if (ended) return lit && lit !== 'line' && !trail ? [lit.ticket] : [];
		const kept = (priv?.offered ?? []).flatMap((t) =>
			moves.kept.includes(t.card) ? [t.ticket] : []
		);
		const at = pointed ?? pinned;
		return [...new Set([...kept, ...(at === null ? [] : [at])])];
	});
	// a ticket leaves with the pointer still on it: nothing says so
	$effect(() => {
		void moves.choosing;
		pointed = null;
	});
	/** The panel over the map's foot on a phone. */
	let dockH = $state(0);
	const barred = $derived(
		pub && moves.route !== null && !moves.digging ? barredFor(pub, me, moves.route, name) : null
	);
	/** A free route you can't pay for: what it still needs. */
	const need = $derived.by(() => {
		if (moves.route === null || moves.digging || moves.ways.length || barred || over) return null;
		const n = needFor(moves.hand, moves.route);
		return n.short ? n : null;
	});
	/** A tunnel about to be dug: what it risks. */
	const risk = $derived(
		moves.route !== null && RULES.routes[moves.route].tunnel && moves.paying && !moves.digging
			? tunnelRisk(moves.hand, moves.paying.cards, !wide)
			: null
	);
	const docked = $derived(moves.choosing || moves.ways.length > 0 || !!need || (ended && wide));
	/** What the tutorial points at on the map, for a phone's camera. */
	const taught = $derived.by(() => {
		const m = tutorial?.target?.match(/^(route|city):(\d+)$/);
		return m ? [`[data-${m[1]}="${m[2]}"]`] : null;
	});
	const focus = $derived(
		wide
			? null
			: focusOf({
					step: counted?.look ?? director.step?.focus ?? taught,
					route: moves.digging ? (pub?.dig?.route ?? null) : moves.route,
					city: moves.city,
					tickets: litTickets,
					under: docked ? dockH + 8 : 0
				})
	);

	// ---- your side -------------------------------------------------------------------------------

	const mat = $derived(pub ? matFor(pub, me, !telling, !wide, root, counted?.totals[me]) : null);
	const tickets = $derived(priv?.tickets ?? []);
	const joined = $derived(tickets.filter((t) => t.done || t.borrowed).length);
	const sections = $derived<FrameSection[]>([
		{
			id: 'cards',
			label: 'Your cards',
			note: `${priv?.hand.length ?? 0} ${priv?.hand.length === 1 ? 'card' : 'cards'}`
		},
		{
			id: 'tickets',
			label: wide ? 'Your tickets' : 'Tickets',
			note: tickets.length ? `${joined} of ${tickets.length} done` : undefined
		}
	]);

	// ---- what to say -----------------------------------------------------------------------------

	const ending = $derived(watch.ending(pub?.outcome ?? [], 'reported a card they did not hold'));
	const ctx = $derived<Ctx | null>(
		pub && {
			pub,
			me,
			legal: moves.legal,
			mode: moves.mode,
			route: moves.route,
			city: moves.city,
			barred,
			picked: moves.kept.length,
			least: moves.least
		}
	);
	const status = $derived.by((): Status => {
		if (counted && !counted.counted) return { text: counted.caption, tone: 'wait' };
		if (telling && director.step) return { text: director.step.title, tone: 'wait' };
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling the cards',
			revealing: 'Turning cards over',
			drawing: 'Drawing cards'
		});
		if (shared || !pub || !ctx) return shared ?? work('Setting up the table');
		if (over || pub.phase === 'scoring') return wait('Game over');
		if (mine) return turn(headline(ctx));
		const others = list(watch.waiting.filter((s) => s !== me).map(name));
		return wait(others ? `Waiting for ${others}` : 'Waiting');
	});
	const hint = $derived.by(() => {
		if (counted && !counted.counted) return '';
		if (telling && director.step) return director.step.sub ?? '';
		if (director.step?.sub) return director.step.sub;
		if (director.note) return director.note;
		if (!ctx || over) return '';
		if (risk && !wide) return risk;
		if (mine || moves.route !== null) return hintFor(ctx);
		return pub?.last !== null ? 'The last round.' : '';
	});
	const payLabel = $derived.by(() => {
		if (moves.digging) return 'Pay and build';
		if (moves.city !== null) return 'Build the station';
		if (moves.route === null) return '';
		const n = routePoints(moves.route);
		return `Build for ${n} ${n === 1 ? 'point' : 'points'}`;
	});
	const payTitle = $derived(
		moves.digging
			? 'Pay with'
			: moves.city !== null
				? `A station in ${city(moves.city)}`
				: moves.route !== null
					? routeName(moves.route)
					: ''
	);

	// ---- what this browser saw -------------------------------------------------------------------

	let log = $state.raw<{ id: number; text: string }[]>([]);
	let lastStory: unknown = null;
	$effect(() => {
		const latest = director.last;
		if (!latest || latest === lastStory) return;
		lastStory = latest;
		untrack(() => {
			const lines = latest.steps.map((s) => (s.sub ? `${s.title}. ${s.sub}` : s.title));
			const from = log[0]?.id ?? 0;
			log = [...lines.map((text, i) => ({ id: from + i + 1, text })).reverse(), ...log].slice(
				0,
				160
			);
		});
	});
	const news = useDiffNewsFeed({
		view: () => watch.pub,
		resetWhen: (prev, next) => next.eventCount < prev.eventCount,
		diff: (prev, next) => newsBetween(prev, next, { me, who })
	});
</script>

{#snippet panel(id: string)}<SidePanel {id} {watch} {log} />{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<img
		src={paint.station(1, root)}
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
				stats={myStats(pub, me, root)}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				turn={mine}
				compact={short}
				onshow={() => show(me)}
				showing={shown === me}
			/>
		</div>
	{/if}
{/snippet}

{#snippet you()}
	{#if mat}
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
			showing={shown === me}
			action="Show your railway"
			onclick={() => show(me)}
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
			{roomy}
			live={!telling}
			totals={counted?.totals ?? null}
			{shown}
			onshow={show}
		/>
	{/if}
{/snippet}

{#snippet scored()}
	{#if pub}
		<Scored
			{pub}
			{me}
			{name}
			seat={shown}
			{lit}
			onseat={(s) => {
				lit = null;
				show(s);
			}}
			onlit={(l) => (lit = l)}
		/>
	{/if}
{/snippet}

{#snippet section(id: string)}
	{#if ended && !wide}
		{@render scored()}
	{:else if id === 'cards'}
		<Hand hand={priv?.hand ?? []} {me} using={moves.paying?.faces ?? null} />
	{:else}
		<Tickets
			{tickets}
			{pinned}
			onpoint={(t) => (pointed = t)}
			onpin={(t) => (pinned = pinned === t ? null : t)}
		/>
	{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls
			{director}
			over={!!ending}
			yours={live.legal.length > 0}
			brief={!wide || room.short}
		/>
	{:else if ending && atMap}
		<PromptAction
			label="Back to the results"
			onclick={() => {
				atMap = false;
				shown = null;
			}}
		/>
	{:else if moves.digging}
		<PromptAction
			label="Take my cards back"
			quiet={moves.ways.length > 0}
			tut="leave"
			onclick={() => moves.send({ type: 'leaveTunnel' })}
		/>
	{:else if moves.can('pass')}
		<PromptAction label="Pass" onclick={() => moves.send({ type: 'pass' })} />
	{:else if wide && director.last && watch.motion && !director.playing}
		<ReplayButton {director} />
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!telling && status.tone === 'wait' ? watch.waiting : []}
		stacked={short}
		low
		slim={w && !short}
		urgency={telling
			? undefined
			: urgency({ tone: status.tone, busy: rs.busy, open: moves.mode === 'look' })}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet map(room: StageRoom, transform: (base: View) => View)}
	{#if pub}
		<Board
			{pub}
			{me}
			{name}
			marks={moves.marks}
			route={moves.digging || scene?.kind === 'dig' ? (pub.dig?.route ?? null) : moves.route}
			city={moves.city}
			tickets={litTickets}
			seat={shown}
			{only}
			points={ended}
			{scene}
			{trail}
			pace={director.pace}
			view={transform(wholeMap(room))}
			onroute={(r) => !telling && !moves.choosing && !moves.digging && moves.tapRoute(r)}
			oncity={(c) => moves.tapCity(c)}
		/>
	{/if}
{/snippet}

{#snippet dock()}
	{#if moves.choosing && priv}
		<ChooseTickets
			offered={priv.offered}
			kept={moves.kept}
			least={moves.least}
			{wide}
			busy={rs.busy}
			bind:height={dockH}
			onkeep={(c) => moves.keep(c)}
			onpoint={(t) => (pointed = t)}
			ondone={() => moves.keepTickets()}
		/>
	{:else if ended}
		<MarginDock label="Where the points came from" {wide}>
			{#snippet head()}<b class="scored-title">Where the points came from</b>{/snippet}
			{@render scored()}
		</MarginDock>
	{:else if need && moves.route !== null}
		<NeedDock
			title={routeName(moves.route)}
			{need}
			grey={RULES.routes[moves.route].colour === null}
			{wide}
			beside={`[data-route="${moves.route}"]`}
			bind:height={dockH}
			onclose={() => moves.tapRoute(moves.route!)}
		/>
	{:else if moves.ways.length}
		<PayDock
			title={payTitle}
			ways={moves.ways}
			picked={moves.paying}
			{wide}
			busy={rs.busy}
			warn={wide ? risk : null}
			label={payLabel}
			beside={moves.route !== null ? `[data-route="${moves.route}"]` : null}
			bind:height={dockH}
			onpick={(i) => (moves.way = i)}
			onpay={() => moves.pay()}
			onclose={moves.digging ? undefined : () => moves.reset()}
		/>
	{/if}
{/snippet}

{#snippet over_()}
	{#if pub && !pub.finals.length && (wide || !(docked || telling))}
		<Races {pub} {me} {name} wide={roomy} shown={line} onshow={showLine} />
	{/if}
	{#if scene?.kind === 'dig'}<DigShow dig={scene} />{/if}
{/snippet}

{#snippet board()}
	<div class="middle" class:wide>
		<Stage class="ml-stage" {news} dock={docked ? dock : undefined} over={over_}>
			{#snippet children(room)}
				<PanZoom
					{room}
					of="the map"
					bounds={BOUNDS}
					initial={(base) => (wide ? IDENTITY : openingView(base))}
					resetKey={wide}
					{focus}
					still={wide}
					buttons={false}
					children={map}
				/>
			{/snippet}
		</Stage>
		<!-- no more turns: the scores are counted where they were chosen -->
		{#if counted}
			<ScoreTold scene={counted} who={who(counted.seat)} {wide} />
		{:else if pub}
			<Turn
				{pub}
				{me}
				marks={moves.marks}
				mode={moves.mode}
				open={moves.open}
				ready={moves.routes.size}
				canStation={moves.cities.size > 0}
				canTickets={moves.can('drawTickets')}
				{wide}
				ontake={(slot) => moves.take(slot)}
				ondeck={() => moves.send({ type: 'takeDeck' })}
				ontickets={() => moves.send({ type: 'drawTickets' })}
				onmode={(m) => moves.start(m)}
			/>
		{/if}
	</div>
{/snippet}

<GameShell
	title="Mainline"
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
	<TableFrame bind:wide bind:tab {opponents} {you} {head} {sections} {section} {board} {bar} />
	{#if ending && !director.playing && !tutorial?.active && !atMap}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins; a tie goes to more tickets done, then fewer stations built, then the longest line"
			trend={pub ? trendOf(pub) : null}
			breakdown={pub ? breakdownOf(pub) : []}
			rowLabel="Points"
			breakdownLabel="where the points came from"
			look={{ label: 'See the points on the map', onclick: lookBack }}
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>

<style>
	.middle {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-direction: column;
	}
	.middle.wide {
		flex-direction: row;
	}
	.scored-title {
		font: 700 1rem/1.2 var(--font-brand);
	}
	/* the sea runs to every edge */
	.middle.wide :global(.ml-stage) {
		border-radius: 1rem;
	}
	:global(.ml-stage) {
		--table: var(--ml-sea);
		background: var(--ml-sea);
		color: var(--ink);
	}
</style>
