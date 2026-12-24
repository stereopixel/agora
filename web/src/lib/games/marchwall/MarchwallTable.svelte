<!--
	A Marchwall table for one seat, on the shared frame (docs/ui-standard.md): the map takes nearly
	all the screen, the others in one row over it, and down your side the tile being placed with the
	followers that could go with it, then what you hold. A turn is drafted on the map and sent with
	one button in the bar. Everything shown comes from the engine snapshot.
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
	import { compactLandscape } from '#lib/design/table/placement.svelte.js';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import Stage from '#lib/design/table/Stage.svelte';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import {
		pieceKey,
		type Action,
		type Feature,
		type Piece,
		type PrivateView,
		type PublicView
	} from '#lib/engine/marchwall.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { watchChange } from '../changes.svelte.js';
	import { useNewsFeed } from '../feeds.svelte.js';
	import type { NewsItem } from '../news.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import Board from './Board.svelte';
	import CountTold from './CountTold.svelte';
	import Discarded from './Discarded.svelte';
	import { Draft } from './draft.svelte.js';
	import { claimsOf, sameFeature } from './features.js';
	import { finalPoints } from './final.js';
	import HowToPlay from './HowToPlay.svelte';
	import { marksFor } from './marks.js';
	import { matFor, myStats } from './mat.js';
	import { newsItem } from './news.js';
	import { followerHref } from './px.js';
	import Reference from './Reference.svelte';
	import Rivals from './Rivals.svelte';
	import { layoutOf } from './rulebook.js';
	import Claims from './side/Claims.svelte';
	import TurnPanel from './side/TurnPanel.svelte';
	import SidePanel from './SidePanel.svelte';
	import { confirmLabel, turnWords } from './status.js';
	import { endCue, storyFor, type Scene } from './story.js';
	import TileThumb from './TileThumb.svelte';
	import { heldView, standing } from './told.js';
	import { breakdownOf, trendOf } from './trend.js';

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
	const root = $derived(artRoot('marchwall', watch.art));
	provideArt(() => root);
	const { name, who, avatar } = watch;
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	let wide = $state(false);
	let tab = $state('turn');

	// ---- what just happened: told a step at a time; the table shows what the story has reached ----

	interface Shown {
		pub: PublicView | null;
		priv: PrivateView | null;
		legal: Action[];
	}
	const story = useStory<Shown>({ game: 'marchwall', motion: () => watch.motion });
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
				storyFor(prev, now, { me, who, root }),
				untrack(() => live)
			);
			if (prev && !prev.outcome && now.outcome) {
				const outcome = now.outcome;
				director.whenShown(() => void sfx().playAll([endCue(outcome, me)]));
			}
		}
	);
	/** A story holds the bar and the next turn until it has been told. */
	const telling = $derived(story.telling);

	/** What is drawn: the update being told, with what the story has yet to tell held back. */
	const pub = $derived(told.pub && heldView(told.pub, director.held));
	const over = $derived(pub?.phase === 'finished');

	// ---- your turn -------------------------------------------------------------------------------

	const draft = new Draft({
		pub: () => told.pub,
		previews: () => told.priv?.previews ?? [],
		legal: () => (telling ? [] : told.legal),
		me: () => me,
		who
	});
	const marks = $derived(
		marksFor({
			myMove: draft.myMove && !rs.busy,
			drafted: !!draft.space,
			choices: draft.choices,
			chosen: !!draft.choice
		})
	);
	useSounds({
		packs: ['marchwall'],
		myTurn: () => draft.myMove
	});

	type Guard = {
		space?: [number, number];
		rot?: number;
		spot?: string | null;
		allowTurn?: boolean;
		allowConfirm?: boolean;
	};
	const guard = $derived((tutorial?.guard?.ui ?? null) as Guard | null);
	/** The tutorial asks for something else: it says so and nothing changes. */
	function barred(wrong: (g: Guard) => boolean): boolean {
		if (!tutorial?.active) return false;
		if (tutorial.interactive && !(guard && wrong(guard))) return false;
		tutorial.nudge();
		return true;
	}
	$effect(() => {
		if (!tutorial?.active) return;
		const next = {
			myMove: draft.myMove,
			space: draft.space,
			turned: draft.turned,
			chosen: draft.choice ? pieceKey(draft.choice.piece) : null
		};
		untrack(() => tutorial.reportDraft(next));
	});

	function lay(x: number, y: number) {
		if (rs.busy || barred((g) => !!g.space && (g.space[0] !== x || g.space[1] !== y))) return;
		if (draft.space?.x === x && draft.space.y === y) return turnTile();
		askedFor = null;
		draft.lay(x, y);
		if (!wide) tab = 'turn';
	}
	function turnTile() {
		if (rs.busy || barred((g) => g.allowTurn === false)) return;
		const was = draft.space?.rot ?? draft.turned;
		draft.turn();
		if ((draft.space?.rot ?? draft.turned) !== was)
			director.whenShown(() => void sfx().playAll([{ id: 'marchwall.turn' }]));
	}
	function send(piece: Piece) {
		if (rs.busy || barred((g) => 'spot' in g && g.spot !== pieceKey(piece))) return;
		draft.send(piece);
	}
	function confirm() {
		const a = draft.action;
		if (!a || rs.busy) return;
		const wrong = (g: Guard) =>
			g.allowConfirm === false ||
			(!!g.space && (a.x !== g.space[0] || a.y !== g.space[1])) ||
			(g.rot !== undefined && a.rot !== g.rot) ||
			('spot' in g && (a.deploy ? pieceKey(a.deploy) : null) !== g.spot);
		if (barred(wrong)) return;
		void watch.play(a);
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
		const el = e.target as HTMLElement | null;
		if (el?.closest('input, textarea, select, dialog')) return;
		if (e.key === 'Escape' && (draft.space || askedFor)) {
			draft.clear();
			askedFor = null;
		} else if (e.key.toLowerCase() === 'r' && draft.myMove) turnTile();
		else if (e.key === 'Enter' && draft.space && !el?.closest('button, a, [role="button"]'))
			confirm();
		else return;
		e.preventDefault();
	}

	// ---- looking at the map ----------------------------------------------------------------------

	/** The feature asked about, found again as it grows. */
	let askedFor = $state.raw<Feature | null>(null);
	const asked = $derived((askedFor && pub?.features.find((f) => sameFeature(f, askedFor))) ?? null);
	const claims = $derived(pub ? claimsOf(pub.features, me) : []);
	let spotlit = $state<number | null>(null);
	const pick = (seat: number) => (spotlit = spotlit === seat ? null : seat);
	const placer = $derived(pub?.events.findLast((e) => e.kind === 'placed')?.seat ?? null);
	/** The results are put away to look at the finished map. */
	let atMap = $state(false);
	const ending = $derived(watch.ending(pub?.outcome ?? [], 'tampered with the deck'));
	const earned = $derived(
		over && pub && !director.playing ? finalPoints(pub.events, pub.followers) : null
	);

	/** The final count, being told: its card takes the place of the turn and what you hold. */
	const counting = $derived(scene?.kind === 'count' ? scene : null);
	const hold = $derived<FrameSection>({
		id: 'claims',
		label: 'You hold',
		count: wide ? 0 : claims.length
	});
	const sections = $derived<FrameSection[]>(
		counting
			? [{ id: 'count', label: 'The final count', bare: true }]
			: over
				? [hold]
				: [{ id: 'turn', label: 'Tile' }, hold]
	);
	$effect(() => {
		if (counting) tab = 'count';
		else if (over) tab = 'claims';
	});
	/** When you play, while someone else does. */
	const next = $derived.by(() => {
		if (!pub) return '';
		const away = (me - pub.turn + pub.seats) % pub.seats;
		return away === 1
			? 'You play next.'
			: `You play after ${name((me - 1 + pub.seats) % pub.seats)}.`;
	});
	/** On a phone, the sheet opens where a tutorial step points. */
	$effect(() => {
		const at = tutorial?.target ?? '';
		if (wide) return;
		if (/^(drawn-tile|tiles-left|send:)/.test(at)) tab = 'turn';
		else if (at === 'claims') tab = 'claims';
	});

	// ---- what to say -----------------------------------------------------------------------------

	const words = $derived(
		pub && draft.myMove
			? turnWords({
					pub,
					me,
					myMove: true,
					drafted: !!draft.space,
					fits: draft.fits,
					verdict: draft.verdict,
					choice: draft.choice,
					choices: draft.choices
				})
			: null
	);
	const status = $derived.by((): Status => {
		if (counting && !counting.counted) return { text: counting.caption, tone: 'wait' };
		if (telling && director.step) return { text: director.step.title, tone: 'wait' };
		const waiting = watch.waiting.map(name);
		const shared = watch.activityStatus(!!pub, {
			setup: 'Shuffling the tiles',
			shuffling: `${list(waiting)} ${waiting.length > 1 ? 'are' : 'is'} shuffling the tiles`,
			revealing: 'Turning a tile over',
			drawing: 'Drawing a tile'
		});
		if (over && pub) return wait('The map is finished');
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (words) return turn(words.headline);
		return wait(`${name(pub.turn)} is placing a tile`);
	});
	const hint = $derived.by(() => {
		if (telling && director.step) return director.step.sub ?? '';
		if (over) return 'The number over each follower is what it earned at the end.';
		if (words && !rs.busy) return words.hint;
		return director.note ?? '';
	});
	const news = useNewsFeed({
		seq: () => watch.pub?.seq ?? null,
		events: () => watch.pub?.events ?? [],
		build: (fresh) => fresh.map((e) => newsItem(e, who)).filter((x): x is NewsItem => x !== null)
	});
	const CREST = layoutOf('town-four-banner');
</script>

<svelte:window {onkeydown} />

{#snippet panel(_id: string)}<SidePanel events={pub?.events ?? []} {me} {who} />{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference seat={me} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<TileThumb layout={CREST} size="2.6rem" />{/snippet}

{#snippet head({ short }: { short: boolean })}
	<!-- a phone on its side has room for one card: during the count, the one being counted -->
	{#if pub && !(short && counting)}
		<div data-mat-seat={me} data-tut="my-mat">
			<YourCard
				seat={me}
				score={pub.scores[me]}
				scoreLabel="points"
				stats={myStats(pub, me, followerHref(root, me))}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				turn={draft.myMove}
				onshow={() => pick(me)}
				showing={spotlit === me}
			/>
		</div>
	{/if}
{/snippet}

{#snippet you()}
	{#if pub}
		<SeatTile
			mat={matFor(pub, me, (s) => followerHref(root, s))}
			name="You"
			avatar={avatar(me)}
			profile={watch.publicProfile(me)}
			you
			turn={draft.myMove}
			{over}
			compact
			points
			showing={spotlit === me}
			tut="my-mat"
			action="Show your followers on the map"
			onclick={() => pick(me)}
		/>
	{/if}
{/snippet}

{#snippet opponents({ wide: w, short }: { wide: boolean; short: boolean })}
	{#if pub}
		<Rivals {watch} {pub} {me} detail={w && !short} live={!telling} {spotlit} onshow={pick} />
	{/if}
{/snippet}

{#snippet section(id: string)}
	{#if pub}
		{#if id === 'count'}
			{#if counting}
				<CountTold
					scene={counting}
					who={who(counting.seat)}
					total={pub.scores[counting.seat]}
					tall={wide && !compactLandscape.current}
				/>
			{/if}
		{:else if id === 'turn'}
			<TurnPanel
				{draft}
				drawn={pub.drawn}
				left={pub.pile}
				turnKey="{pub.board.length}:{pub.drawn}"
				seat={pub.turn}
				supply={pub.supply[me]}
				{who}
				{next}
				onturn={turnTile}
				onsend={(c) => c && send(c.piece)}
			/>
		{:else}
			<div data-tut="claims">
				<Claims {claims} {asked} {me} {who} onask={(f) => (askedFor = f)} />
			</div>
		{/if}
	{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls {director} over={!!ending} yours={live.legal.length > 0} brief={!wide} />
	{:else if ending && atMap}
		<PromptAction label="Back to the results" onclick={() => (atMap = false)} />
	{:else}
		<div class="flex min-h-11 shrink-0 items-center justify-end gap-2 pe-1.5">
			{#if draft.space}
				<PromptAction
					label={wide ? 'Take it back' : 'Back'}
					quiet
					disabled={rs.busy}
					tut="turn-back"
					onclick={() => !barred(() => false) && draft.clear()}
				/>
				{#if !wide && draft.fits > 1}
					<PromptAction label="Turn" quiet disabled={rs.busy} tut="turn-tile" onclick={turnTile} />
				{/if}
				<PromptAction
					label={confirmLabel(draft, !wide)}
					disabled={rs.busy}
					tut="turn-confirm"
					onclick={confirm}
				/>
			{:else if wide && director.last && watch.motion && !director.playing}
				<ReplayButton {director} />
			{/if}
		</div>
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!telling && status.tone === 'wait' ? watch.waiting : []}
		stacked={short || !w}
		slim={w && !short}
		urgency={telling
			? undefined
			: urgency({ tone: status.tone, busy: rs.busy, open: !draft.space })}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet board()}
	<Stage {news}>
		{#snippet children(room)}
			{#if pub}
				<Board
					{room}
					board={pub.board}
					features={pub.features}
					followers={pub.followers}
					stands={standing(told.pub!, director.held)}
					held={director.held}
					landed={director.landed}
					{scene}
					pace={director.pace}
					draft={draft.space}
					spaces={draft.spaces}
					rotAt={(x, y) => draft.rotAt(x, y)}
					drawn={pub.drawn}
					{marks}
					choices={draft.choices}
					chosen={draft.choice?.piece ?? null}
					{placer}
					{spotlit}
					{asked}
					{earned}
					{me}
					avatar={avatar(me) ?? null}
					{who}
					onspace={lay}
					onspot={send}
					onask={(f) => (askedFor = sameFeature(f, askedFor) ? null : f)}
				/>
				{#if scene?.kind === 'discard'}<Discarded tile={scene.tile} />{/if}
			{/if}
		{/snippet}
	</Stage>
{/snippet}

<GameShell
	title="Marchwall"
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
	{#if ending && pub && !director.playing && !tutorial?.active && !atMap}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins"
			trend={trendOf(pub)}
			breakdown={breakdownOf(pub)}
			rowLabel="Points from"
			breakdownLabel="where the points came from"
			look={{ label: 'Look at the map', onclick: () => (atMap = true) }}
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>
