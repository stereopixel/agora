<!--
	A Briarwood table for one seat, on the shared frame (docs/ui-standard.md): your faction, your
	cards and what you can do down the side, the others in one row, and the woods in the rest. An
	action is pressed, its glades are marked, one is tapped and the bar confirms it. Everything shown
	comes from the engine snapshot; the engine checks every move.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import MotionLayer from '#lib/design/motion/MotionLayer.svelte';
	import PanZoom from '#lib/design/table/PanZoom.svelte';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import SeatTile from '#lib/design/table/SeatTile.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import ReplayButton from '#lib/design/motion/ReplayButton.svelte';
	import StoryControls from '#lib/design/motion/StoryControls.svelte';
	import { useStory } from '../story.svelte.js';
	import { lowSide } from '#lib/design/table/placement.svelte.js';
	import TableFrame, { type FrameSection } from '#lib/design/table/TableFrame.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import type { View } from '#lib/games/fit.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/briarwood.js';
	import { watchChange } from '../changes.svelte.js';
	import { useNewsFeed } from '../feeds.svelte.js';
	import { useSounds } from '../sounds.svelte.js';
	import StallNotice from '../StallNotice.svelte';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { turn, wait, work, type Status } from '../watch.svelte.js';
	import BattleSheet from './BattleSheet.svelte';
	import Board from './Board.svelte';
	import { FACTION_NAME, FACTION_SHORT, RULES, asWanderer, isWanderer } from './data.js';
	import { noMarks } from './draft.js';
	import { winRule } from './ending.js';
	import { eventText } from './eventText.logic.js';
	import { gladeFacts } from './explain.js';
	import { heldView } from './held.js';
	import { R as GLADE_R } from './board.logic.js';
	import { liveSheet } from './battle.js';
	import BoardSheet from './faction/BoardSheet.svelte';
	import FactionBoard from './faction/FactionBoard.svelte';
	import HeldCard from './HeldCard.svelte';
	import Holdings from './Holdings.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import { matFor } from './mat.js';
	import { newsOf } from './news.js';
	import PileSheet from './PileSheet.svelte';
	import Piles from './Piles.svelte';
	import { ofType } from './plan.js';
	import { ART, portraitOf } from './px.js';
	import Reading from './Reading.svelte';
	import Reference from './Reference.svelte';
	import Portrait from './rules/Portrait.svelte';
	import Satchel from './Satchel.svelte';
	import { tileMat } from './seats/mats.js';
	import { seatPanel } from './seats/panel.js';
	import Rivals from './seats/Rivals.svelte';
	import Actions from './side/Actions.svelte';
	import Answers from './side/Answers.svelte';
	import Cards from './side/Cards.svelte';
	import ChoiceDock from './side/ChoiceDock.svelte';
	import Setup from './side/Setup.svelte';
	import SidePanel from './SidePanel.svelte';
	import { PACK, endCue } from './sounds.js';
	import { storyFor, type Scene } from './story.js';
	import { Planner } from './turn/planner.svelte.js';
	import { rehearsal, type Rehearsal } from './turn/rehearse.js';
	import { onBoard } from './board-acts.js';
	import { TURN_PLAN } from './tiles/steps.js';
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
	const tutorial = useTutorial();
	const me = $derived(watch.snap?.me ?? rs.seat ?? 0);
	let wide = $state(false);
	let tab = $state('actions');

	// ---- what just happened: told a step at a time; the table shows what the story has reached ----

	interface Shown {
		pub: PublicView | null;
		priv: PrivateView | null;
		legal: Action[];
	}
	const story = useStory<Shown>({ game: 'briarwood', motion: () => watch.motion });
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
		(was, now) => {
			if (!now) return;
			if (was && now.logged < was.logged) return director.skip();
			director.play(
				storyFor(was, now, { me, name }),
				untrack(() => live)
			);
			if (was && !was.outcome && now.outcome) {
				const rank = now.outcome.find((o) => o.seat === me)?.rank;
				director.whenShown(() => void sfx().playAll([endCue(rank)]));
			}
		}
	);

	const p = new Planner(
		() => ({
			pub: told.pub,
			priv: told.priv,
			// a scene is still being told: your answers wait for it
			legal: director.scene ? [] : told.legal,
			me,
			busy: rs.busy,
			wide,
			confirms: prefs.confirmMoves,
			name,
			play: watch.play
		}),
		// read once: a rehearsal is set up as the table opens
		(() => (rehearse ? rehearsal(rehearse) : undefined))()
	);
	const pub = $derived(told.pub);
	/** The woods and the points as the story has told them. */
	const shownPub = $derived(pub && heldView(pub, director.held));
	useSounds({ packs: [PACK], myTurn: () => p.myTurn });
	const news = useNewsFeed({
		seq: () => watch.pub?.logged ?? null,
		events: () => watch.pub?.events ?? [],
		build: (_fresh, count) =>
			watch.pub
				? newsOf(watch.pub.events, count, { who: name, text: (e) => eventText(e, name) })
				: null
	});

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

	/** A glade, or a seat's faction board, opened to be looked at. */
	let looking = $state<number | null>(null);
	let visiting = $state<number | null>(null);
	let dockH = $state(0);

	// ---- your side -------------------------------------------------------------------------------

	const mat = $derived(shownPub ? matFor(shownPub, me) : null);
	const panel = $derived(mat ? seatPanel(mat) : null);
	const hand = $derived(p.hand.length);
	const over = $derived(pub?.phase.type === 'over');
	/** Before the woods are yours: what you pick takes the actions' place. */
	const settingUp = $derived(
		p.myTurn &&
			(p.choosing ||
				p.lordChoices.length > 0 ||
				(p.setup?.type === 'faction' &&
					p.setup.faction === 'marquise' &&
					!!pub?.marquise?.toPlace.length &&
					pub.marquise.dam !== null))
	);
	const handSection = $derived<FrameSection>(
		p.handMode === 'pile'
			? { id: 'cards', label: 'Your supporters', note: `${p.pile.length}` }
			: {
					id: 'cards',
					label: 'Your cards',
					note: `${hand} / ${RULES.handLimit} at Dusk`,
					warn: hand > RULES.handLimit ? `${hand}/${RULES.handLimit}` : undefined
				}
	);
	const actionSection = $derived<FrameSection>(
		settingUp
			? {
					id: 'actions',
					label: p.setup?.type === 'pick' ? 'Factions' : p.choosing ? 'Characters' : 'Pick one'
				}
			: {
					id: 'actions',
					label: p.now?.label ?? 'Your turn',
					note: p.now?.left === undefined ? undefined : `${p.now.left} left`
				}
	);
	const sections = $derived.by<FrameSection[]>(() => {
		if (over) return wide ? [handSection] : [handSection, { id: 'board', label: 'Faction' }];
		const holds = p.hand.length > 0 || p.pile.length > 0 || !!p.faction;
		// a Vagabond's items pay for everything it does: beside the actions, above them where both show
		const items: FrameSection[] =
			isWanderer(p.faction) && !p.choosing ? [{ id: 'items', label: 'Your items' }] : [];
		return [
			...(wide ? items : []),
			// a discard needs the room: nothing can be done until it is made; and while your hand is
			// asked for, the turn's plan is only in its way
			...(settingUp ||
			!wide ||
			((actions.length || (!p.now && p.handMode === 'read')) &&
				!p.discardNeed &&
				!(p.itemMode && lowSide.current))
				? [actionSection]
				: []),
			...(wide ? [] : items),
			...(holds ? [handSection] : []),
			...(!wide && p.faction ? [{ id: 'board', label: 'Faction' }] : [])
		];
	});
	/** This step's actions, but for those your own board is the button of (`board-acts.ts`). */
	const actions = $derived([
		...(wide ? [] : p.ministers),
		...p.tilesNow.filter(
			(t) =>
				!t.id.startsWith('col-') &&
				!onBoard(t.id, wide) &&
				// rare ones stay out of sight until they can be done
				!(/^(disgrace|coalition|dominance|buy)$/.test(t.id) && t.why)
		)
	]);
	/** What the turn asks for is where the phone's sheet opens. */
	const asks = $derived.by(() => {
		if (!p.myTurn || !pub) return null;
		if (settingUp) return 'actions';
		if (p.itemMode) return 'items';
		if (p.pricing || p.now?.id === 'rites') return p.handMode === 'read' ? 'board' : 'cards';
		if (p.faction === 'eyrie' && p.stage?.type === 'day' && (p.turn?.column ?? -1) >= 0)
			return 'board';
		return p.handMode === 'read' ? 'actions' : 'cards';
	});
	/** The part of your side a tutorial step points at. */
	const pointed = $derived.by(() => {
		const at = tutorial?.target ?? '';
		if (/^(act|pick|char|lord|works):/.test(at)) return 'actions';
		if (/^(card|edict-col):/.test(at) || at === 'my-hand') return 'cards';
		if (/^item:/.test(at) || at === 'satchel') return 'items';
		if (at === 'my-holdings') return 'board';
		return null;
	});
	$effect(() => {
		const to = pointed ?? asks;
		if (to && !wide) tab = to;
	});

	// ---- what to say -----------------------------------------------------------------------------

	/** The results are put away to look at the woods as they ended. */
	let atWoods = $state(false);
	const ending = $derived(watch.ending(pub?.outcome ?? [], 'played a card they didn’t hold'));
	/** R12.1: a claim about a hidden card that turned out false. */
	const forfeit = $derived(pub?.events.find((e) => e.type === 'forfeit'));
	const track = $derived(pub ? turnTrack(pub) : []);
	const status = $derived.by((): Status => {
		if (director.step) return { text: director.step.title, tone: 'wait' };
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling',
			revealing: 'Drawing',
			drawing: 'Rolling'
		});
		if (shared || !pub) return shared ?? work('Setting up the table');
		if (over) return wait('Game over');
		if (p.myTurn && p.say) return turn(headline(p.say));
		return wait('Waiting');
	});
	const hint = $derived.by(() => {
		if (director.step) return director.step.sub ?? '';
		if (director.note) return director.note;
		if (!pub || rs.busy || over) return '';
		if (p.myTurn) return p.say ? hintFor(p.say) : '';
		return waitingHint(pub, name);
	});
	/** A scene holds the bar; your own small moves leave its answers alone. */
	const telling = $derived(story.telling);
	/** The battle on its sheet: the story's, or one that waits for someone's choice. */
	const sheet = $derived(
		scene?.kind === 'battle'
			? scene
			: telling || !shownPub || p.dockOpen
				? null
				: liveSheet(shownPub)
	);
	let sheetH = $state(0);
	let foughtAt = $state.raw<{ x: number; y: number } | null>(null);
	/** On a phone the camera brings the battle's glade above its sheet. */
	const framed = $derived.by(() => {
		if (wide || !sheet || !foughtAt || !sheetH) return null;
		const { x, y } = foughtAt;
		const r = GLADE_R * 1.2;
		return { box: { x0: x - r, y0: y - r, x1: x + r, y1: y + r }, bottom: sheetH + 12 };
	});
	const busyGlades = $derived(
		new Set(
			(shownPub?.glades ?? []).flatMap((g, i) =>
				g.tokens.length ||
				g.buildings.some((b) => b !== 'ruin') ||
				g.warriors.some((n) => n > 0) ||
				[shownPub?.vagabond, shownPub?.vagabond2].some(
					(v) => v?.place && 'glade' in v.place && v.place.glade === i
				)
					? [i]
					: []
			)
		)
	);

	/** The corner of the stage the piles take (CSS pixels). */
	const PILES = { w: 116, h: 68 };
	const bounds = { x0: -200, y0: -200, x1: 2200, y1: 2200 };
	const picking = $derived(p.draft?.type === 'pick' ? p.draft.faction : null);
</script>

{#snippet panelBody(id: string)}
	<SidePanel
		{id}
		{watch}
		{pub}
		priv={told.priv}
		{me}
		pile={p.pile}
		edictPlan={p.edictPlan}
		{name}
	/>
{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet reference()}<Reference {track} seat={me} />{/snippet}
{#snippet crest()}<Portrait faction="marquise" size={48} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}

{#snippet holdings()}
	<div data-tut="my-holdings">
		<Holdings
			{pub}
			seat={me}
			{me}
			pile={wide && (over || handSection.label === 'Your supporters') ? [] : p.pile}
			edictPlan={p.edictPlan}
			oncolumn={wide && p.edicting && p.edictCard ? p.addToEdict : undefined}
			onremove={p.edicting ? p.takeFromEdict : undefined}
			acts={p.acts}
		/>
	</div>
{/snippet}

{#snippet head()}
	{#if panel}
		<div data-mat-seat={me} data-tut="seat:{me}">
			<YourCard
				{...panel}
				stats={isWanderer(p.faction) ? [] : panel.stats.filter((s) => !/^cards?$/.test(s.label))}
				avatar={avatar(me)}
				profile={watch.publicProfile(me)}
				turn={p.myTurn}
				faction={p.faction ? FACTION_NAME[p.faction] : undefined}
				onfaction={p.faction ? () => (visiting = me) : undefined}
				portrait={p.faction ? ART.href(portraitOf(p.faction)) : null}
			>
				{#if p.faction && !(isWanderer(p.faction) && p.choosing)}<div class="mine-board">
						{@render holdings()}
					</div>{/if}
			</YourCard>
		</div>
	{/if}
{/snippet}

{#snippet you()}
	{#if pub}
		<SeatTile
			mat={tileMat(shownPub ?? pub, me)}
			name="You"
			avatar={avatar(me)}
			profile={watch.publicProfile(me)}
			you
			turn={p.myTurn}
			{over}
			status={p.faction ? FACTION_SHORT[p.faction] : undefined}
			compact
			points
			tut="seat:{me}"
			action={p.faction ? 'Open your faction board' : 'You, no faction yet'}
			onclick={() => p.faction && (visiting = me)}
		/>
	{/if}
{/snippet}

{#snippet opponents({ wide: w, short }: { wide: boolean; short: boolean })}
	{#if pub}
		<Rivals
			{watch}
			pub={shownPub ?? pub}
			{me}
			detail={w && !short}
			live={!telling}
			onvisit={(s) => (visiting = s)}
		/>
	{/if}
{/snippet}

{#snippet section(id: string)}
	{#if id === 'actions'}
		{#if settingUp}<Setup {p} />{:else if p.faction && !actions.length}
			<p class="px-1 py-1.5 text-sm text-ink-soft">
				{p.now
					? p.pricing
						? 'Press them on your faction’s board.'
						: 'Nothing to do in this step.'
					: TURN_PLAN[p.faction]}
			</p>
		{:else if p.faction}<Actions items={actions} chosen={p.acts.chosen} />{:else}
			<p class="px-2 py-3 text-sm text-ink-soft">Your turn to pick a faction comes soon.</p>
		{/if}
	{:else if id === 'items' && pub}
		<div data-tut="satchel">
			<Satchel
				pub={asWanderer(pub, p.faction)}
				part="items"
				pickable={p.itemMode ? p.itemOk : null}
				picked={p.itemPicks}
				onpick={p.onItem}
				usable={(i) => p.itemUse(i).length > 0}
				onuse={p.useItem}
				chosen={p.acts.chosen}
			/>
		</div>
	{:else if id === 'cards'}
		<Cards {p} {wide} />
	{:else if id === 'board'}
		{@render holdings()}
	{/if}
{/snippet}

{#snippet answers()}
	{#if telling}
		<StoryControls {director} over={!!ending} yours={live.legal.length > 0} brief={!wide} />
	{:else if ending && atWoods}
		<PromptAction label="Back to the results" onclick={() => (atWoods = false)} />
	{:else}
		<div class="flex items-center gap-2">
			{#if director.last && watch.motion && !p.draft}
				<ReplayButton {director} />
			{/if}
			<Answers {p} />
		</div>
	{/if}
{/snippet}

{#snippet bar({ short, wide: w }: { wide: boolean; short: boolean })}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={!director.step && status.tone === 'wait' ? watch.waiting : []}
		phases={track}
		stacked={short}
		slim={w && !short}
		urgency={telling ? undefined : urgency({ tone: status.tone, busy: rs.busy, open: p.openTurn })}
		action={answers}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}

{#snippet woods(sea: StageRoom, transformView?: (base: View) => View)}
	{#if shownPub}
		<Board
			pub={shownPub}
			{sea}
			{transformView}
			{me}
			myAvatar={avatar(me)}
			myName={name(me)}
			targets={p.targets}
			picked={p.at ?? p.from ?? (p.draft ? null : p.mill)}
			marks={p.move?.marks ?? noMarks()}
			ontap={p.myTurn ? p.tap : undefined}
			oninspect={(g) => p.lookAt(g) || (looking = g)}
			facts={(g) => gladeFacts(shownPub, g, name).join('\n')}
			forests={p.forests}
			pawnGhost={p.pawnGhost}
			onforest={p.myTurn ? p.tapForest : undefined}
			fought={sheet?.glade ?? null}
			bind:foughtAt
			plots={told.priv?.plots ?? []}
			corner={PILES}
		/>
	{/if}
{/snippet}

{#snippet dock()}<ChoiceDock {p} {name} {wide} bind:height={dockH} />{/snippet}

{#snippet board()}
	<Stage class="bw-stage" {news} dock={p.dockOpen ? dock : undefined}>
		{#snippet children(room)}
			{#if pub}
				<PanZoom
					room={{ ...room, keep: [...room.keep, { x: 0, y: 0, ...PILES }] }}
					of="the woods"
					{bounds}
					focus={framed}
					still={wide}
					buttons={false}
					children={woods}
				/>
				<div class="absolute top-2 left-2 z-10" data-tut="piles">
					<Piles {pub} onopen={(t) => (p.pileTab = t)} />
				</div>
				{#if sheet}
					{#key sheet.glade}
						<BattleSheet
							{sheet}
							{me}
							{name}
							{wide}
							busy={busyGlades}
							still={scene?.kind !== 'battle'}
							bind:height={sheetH}
						/>
					{/key}
				{/if}
				{#if scene?.kind === 'card'}
					<HeldCard
						face={scene.face}
						seat={scene.seat}
						who={scene.seat === me ? 'You' : name(scene.seat)}
						ms={scene.ms}
					/>
				{/if}
				{#if picking}
					<!-- the faction you are looking at, whole: the woods matter only once you have one -->
					<div class="page" data-tut="faction-page">
						{#key picking}
							<FactionBoard
								pub={{
									...pub,
									players: pub.players.map((x, s) => (s === me ? { ...x, faction: picking } : x))
								}}
								seat={me}
								{me}
								{name}
								pile={[]}
								edictPlan={[]}
							/>
						{/key}
					</div>
				{/if}
			{/if}
		{/snippet}
	</Stage>
{/snippet}

<GameShell
	title="Briarwood"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[
		{ id: 'log', label: 'Log', icon: 'list' },
		...(watch.priv?.seen.length
			? [{ id: 'factions', label: 'Factions', icon: 'shield' } as const]
			: [])
	]}
	panel={panelBody}
	{reference}
	{crest}
	{rules}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<TableFrame
		roomy
		bind:wide
		bind:tab
		{opponents}
		{you}
		{head}
		{sections}
		{section}
		{board}
		{bar}
	/>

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
		<BoardSheet {pub} bind:seat={visiting} {me} {name} pile={p.pile} edictPlan={p.edictPlan} />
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
	<Reading {p} />
	{#if ending && !director.playing && !tutorial?.active && !atWoods}
		<Results
			headline={ending.headline}
			message={forfeit ? eventText(forfeit, name) : ending.message}
			tone={ending.tone}
			standings={ending.standings.map((s) => {
				const f = pub?.players[s.seat]?.faction;
				return f ? { ...s, name: `${s.name} · ${FACTION_SHORT[f]}` } : s;
			})}
			rule={pub ? winRule(pub) : undefined}
			look={{ label: 'Look at the woods', onclick: () => (atWoods = true) }}
			{home}
			{again}
		/>
	{/if}
	<MotionLayer {director} />
</GameShell>

<style>
	:global(.bw-stage) {
		background: var(--bw-ground);
		color: var(--ink);
	}
	.mine-board {
		margin-top: 0.5rem;
		border-top: 1px solid var(--line);
		padding-top: 0.5rem;
	}
	.page {
		position: absolute;
		inset: 0.5rem;
		z-index: 15;
		overflow-y: auto;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		padding: 0.75rem;
		box-shadow: var(--ui-panel-shadow);
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.mine-board {
			margin-top: 0.1rem;
			padding-top: 0.35rem;
		}
	}
</style>
