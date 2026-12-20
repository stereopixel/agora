<!--
	A Marchwall table for one seat (M16): the board takes the whole width on its countryside, the
	players float small over its top corners, and the drawn tile (whoever drew it) and the turn bar
	lie along the bottom. Every answer is in the
	prompt bar. Moves are drafted on the board (a tap picks a space or a spot, the bar sends it),
	and everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import PlayersPanel from '../PlayersPanel.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { useSounds } from '../sounds.svelte.js';
	import { voiceOf } from '#lib/audio/cue.js';
	import FxLayer from '#lib/fx/FxLayer.svelte';
	import { FxPlayer } from '#lib/fx/fx.svelte.js';
	import { urgency } from '../urgency.js';
	import { GameTable } from '../table.svelte.js';
	import { list, work } from '../watch.svelte.js';
	import {
		pieceKey,
		type Action,
		type Follower,
		type Feature,
		type Event,
		type Piece,
		type PrivateView,
		type PublicView
	} from '#lib/engine/marchwall.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import { barWords, turnButtons } from './bar.js';
	import { finalPoints, followerKey } from './beats.js';
	import { pieceName } from './geometry.js';
	import { useBeats } from './beats.svelte.js';
	import Board from './Board.svelte';
	import DrawnTile from './DrawnTile.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Log from './Log.svelte';
	import Reference from './Reference.svelte';
	import { layoutOf } from './rulebook.js';
	import TileThumb from './TileThumb.svelte';
	import Scores from './Scores.svelte';
	import Players, { type Player } from './Players.svelte';
	import TurnButtons from './TurnButtons.svelte';
	import { useDraft } from './draft.svelte.js';
	import { useKeptNews } from './kept.svelte.js';
	import { lastDone } from './news.js';
	import { turnTrack } from './track.js';
	import { PACK, endCue } from './sounds.js';
	import { useBed } from '#lib/audio/beds.svelte.js';

	type Props = TableProps<Action>;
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
	}: Props = $props();
	const watch = new GameTable<PublicView, PrivateView, Action>(() => ({
		rs,
		act,
		leave,
		voteStall,
		voteKick,
		skins
	}));
	const tutorial = useTutorial();
	const { name, who, isBot, online, avatar } = watch;
	provideArt(() => artRoot('marchwall', watch.art));

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const me = $derived(snap?.me ?? rs.seat ?? 0);
	const draft = useDraft({
		pub: () => pub,
		previews: () => watch.priv?.previews ?? [],
		// kept while a move is on its way (the bar's buttons wait), so nothing on the board blinks
		legal: () => watch.legal,
		me: () => me,
		who: (s) => name(s)
	});
	/** The pixel effects over the board (docs/fx.md); `FxLayer` draws them. */
	const fxPlayer = new FxPlayer((seat) => (seat == null ? {} : voiceOf(seat, me, pub?.seats ?? 2)));
	$effect(() => () => fxPlayer.clear());
	const beat = useBeats({
		pub: () => pub,
		me: () => me,
		fx: (c, seed) => fxPlayer.playAll(c, seed)
	});
	// the countryside under it all, and the music dipping while a beat is up
	useBed('marchwall', () => beat.now !== null);
	useSounds<Event>({
		packs: [PACK],
		myTurn: () => watch.legal.length > 0,
		view: () => pub,
		// every other event is a beat, and sounds with it
		map: (events) =>
			events.some((e) => e.kind === 'finished') && pub?.outcome ? [endCue(pub.outcome, me)] : []
	});

	const waitingNames = $derived(watch.waiting.map(name));
	/** What the map says: a tapped follower's earnings, or how to read the numbers. */
	function mapHint(): string {
		if (inspected && inspectedEarned) {
			const role = pieceName(inspected.piece);
			const who = inspected.seat === me ? 'Your' : `${name(inspected.seat)}'s`;
			return inspectedEarned.won
				? `${who} ${role} on a ${inspectedEarned.kind} earned ${inspectedEarned.points}.`
				: `${who} ${role} on a ${inspectedEarned.kind} earned nothing.`;
		}
		return 'Points each follower earned. Tap one to see its feature.';
	}
	/** What the bar says: the runtime's rounds in its words, otherwise the game's. */
	const status = $derived.by((): { text: string; hint: string; tone: 'turn' | 'wait' | 'work' } => {
		if (looking) {
			return { text: 'The final board', hint: mapHint(), tone: 'wait' };
		}
		if (beat.counting) {
			return { text: 'Counting the last points', hint: 'Unfinished features score.', tone: 'wait' };
		}
		const shared = watch.activityStatus(!!pub, {
			setup: 'Shuffling the tiles',
			shuffling: `${list(waitingNames)} ${waitingNames.length > 1 ? 'are' : 'is'} shuffling the tiles`,
			revealing: 'Turning a tile over',
			drawing: 'Drawing a tile'
		});
		if (shared || !pub) return { hint: '', ...(shared ?? work('Setting up the table')) };
		const words = barWords(draft.words(pub));
		return { text: words.headline, hint: words.hint, tone: draft.move ? 'turn' : 'wait' };
	});
	/** A claimed feature picked in the scores panel, shown on the board. */
	let shown = $state.raw<Feature | null>(null);
	/** Looking at the final board instead of the results. */
	let looking = $state(false);
	/** The follower tapped on the final map. */
	let inspected = $state.raw<Follower | null>(null);
	const showFinalTally = $derived(
		(looking || (!!tutorial?.active && pub?.phase === 'finished' && !beat.counting)) && !!pub
	);
	const earned = $derived(showFinalTally && pub ? finalPoints(pub.events, pub.followers) : null);
	const inspectedEarned = $derived(
		inspected && earned ? (earned.get(followerKey(inspected)) ?? null) : null
	);
	$effect(() => {
		void pub?.board.length;
		untrack(() => (shown = null));
	});

	/** The bar's confirm: the next step of the turn, or the one action that plays it. */
	const buttons = $derived(
		turnButtons({
			move: draft.move,
			sends: draft.sends,
			drafted: !!draft.space,
			gain: draft.verdict?.gain ?? 0,
			picked: draft.choice?.open ? draft.choice : null,
			me
		})
	);

	type MarchwallGuardUi = {
		space?: [number, number];
		rot?: number;
		spot?: string | null;
		allowTurn?: boolean;
		allowConfirm?: boolean;
	};
	const guardUi = $derived((tutorial?.guard?.ui ?? null) as MarchwallGuardUi | null);
	$effect(() => {
		if (!tutorial?.active) return;
		const next = {
			move: draft.move,
			space: draft.space,
			turned: draft.turned,
			chosen: draft.choice ? pieceKey(draft.choice.piece) : null
		};
		untrack(() => tutorial.reportDraft(next));
	});

	function tapSpace(x: number, y: number) {
		if (tutorial?.active) {
			if (!tutorial.interactive) return tutorial.nudge();
			if (guardUi?.space && (guardUi.space[0] !== x || guardUi.space[1] !== y))
				return tutorial.nudge();
		}
		draft.tapSpace(x, y);
	}

	function turnTile() {
		if (tutorial?.active && (!tutorial.interactive || guardUi?.allowTurn === false)) {
			return tutorial.nudge();
		}
		draft.turn();
	}

	function tapSpot(p: Piece) {
		if (tutorial?.active) {
			if (!tutorial.interactive) return tutorial.nudge();
			if (guardUi && 'spot' in guardUi && guardUi.spot !== pieceKey(p)) return tutorial.nudge();
		}
		draft.tapSpot(p);
	}

	function go(deploy: Piece | null = null) {
		if (tutorial?.active) {
			if (!tutorial.interactive || guardUi?.allowConfirm === false) return tutorial.nudge();
			if (
				draft.move === 'place' &&
				guardUi?.space &&
				(draft.space?.x !== guardUi.space[0] || draft.space?.y !== guardUi.space[1])
			) {
				return tutorial.nudge();
			}
			if (
				draft.move === 'place' &&
				guardUi?.rot !== undefined &&
				draft.space?.rot !== guardUi.rot
			) {
				return tutorial.nudge();
			}
			if (draft.move === 'deploy' && guardUi && 'spot' in guardUi) {
				const pickedKey = deploy ? pieceKey(deploy) : null;
				if (pickedKey !== guardUi.spot) return tutorial.nudge();
			}
		}
		const action = draft.confirm(deploy);
		if (action) void watch.play(action);
	}

	const news = useKeptNews(() => pub, who);

	const seats = $derived(
		(pub?.scores ?? []).map((score, s) => ({
			name: name(s),
			avatar: avatar(s),
			bot: isBot(s),
			online: isBot(s) || online(s) || s === me,
			score,
			supply: pub!.supply[s],
			awaited: (snap?.waitingOn ?? []).includes(s)
		}))
	);
	const players = $derived<Player[]>(
		seats.map((s, seat) => ({
			seat,
			name: s.name,
			avatar: s.avatar,
			profile: watch.publicProfile(seat),
			bot: s.bot,
			online: s.online,
			score: s.score,
			supply: s.supply,
			turn: pub?.phase === 'placing' && pub.turn === seat,
			last: pub ? lastDone(pub.events, seat) : null
		}))
	);
	const track = $derived(pub ? turnTrack(pub.phase, draft.move) : []);
	/** The rulebook's crest: the walled town with a banner. */
	const CREST = layoutOf('town-four-banner');
	/** The tile of this turn, shown beside the prompt once it is on the board. */
	const justLaid = $derived(pub?.placed != null ? pub.board[pub.placed] : null);
	/** Who laid the newest tile: it wears their colour on the board. */
	const placer = $derived(pub?.events.findLast((e) => e.kind === 'placed')?.seat ?? null);
	/** A player whose followers the board picks out (their panel was tapped). */
	let spotlit = $state<number | null>(null);
	const over = $derived(watch.over);
	const ending = $derived(watch.ending(pub?.outcome ?? [], 'tampered with the deck'));
	const shownDiscard = $derived(beat.now?.beat.kind === 'discard' ? beat.now.beat : null);
</script>

{#snippet panel(id: string)}
	{#if id === 'scores'}
		<Scores
			{seats}
			{me}
			features={pub?.phase === 'finished' ? null : (pub?.features ?? [])}
			{shown}
			onshow={(f) => (shown = shown === f ? null : f)}
		/>
	{:else if id === 'players'}
		<PlayersPanel {watch} seats={seats.map((_, i) => i)} />
	{:else}
		<Log events={pub?.events ?? []} {who} />
	{/if}
{/snippet}

{#snippet notice()}
	<StallNotice {watch} />
{/snippet}

{#snippet action()}
	{#if looking}
		<PromptAction
			label="Back to results"
			onclick={() => {
				looking = false;
				inspected = null;
			}}
		/>
	{:else if beat.counting}
		<PromptAction label="Show results" onclick={beat.skip} />
	{:else if draft.move}
		<TurnButtons
			back={buttons.back}
			confirm={buttons.confirm?.label ?? null}
			disabled={rs.busy}
			onback={draft.back}
			onconfirm={() => go(buttons.confirm?.piece ?? null)}
		/>
	{/if}
{/snippet}

{#snippet top()}
	<Players
		{players}
		{me}
		{spotlit}
		onspotlight={(seat) => (spotlit = spotlit === seat ? null : seat)}
	/>
{/snippet}

{#snippet bottom()}
	<div class="flex items-end gap-2">
		<DrawnTile
			layout={pub?.drawn ?? justLaid?.tile ?? null}
			rot={pub?.drawn != null ? (draft.space?.rot ?? draft.turned) : (justLaid?.rot ?? 0)}
			seat={pub?.turn ?? null}
			onturn={draft.move === 'place' ? turnTile : null}
			left={pub?.pile ?? null}
		/>
		<TurnBar
			class="min-w-0 flex-1"
			headline={status.text}
			hint={status.hint}
			tone={status.tone}
			seats={status.tone === 'wait' ? watch.waiting : []}
			phases={track}
			urgency={urgency({
				tone: status.tone,
				busy: rs.busy,
				open: draft.move === 'place' && !draft.space
			})}
			action={draft.move || beat.counting || looking ? action : undefined}
			notice={watch.notice ? notice : undefined}
		/>
	</div>
{/snippet}

{#snippet discarded()}
	{#if shownDiscard}
		<div class="flex h-full items-center justify-center">
			<div class="plate flex items-center gap-3 p-3">
				<DrawnTile
					layout={shownDiscard.tile}
					rot={0}
					seat={shownDiscard.seat}
					onturn={null}
					left={null}
				/>
				<p class="max-w-48 text-sm font-semibold">This tile fits nowhere: back in the box.</p>
			</div>
		</div>
	{/if}
{/snippet}

{#snippet reference()}
	<Reference {track} seat={me} />
{/snippet}

{#snippet crest()}
	<TileThumb layout={CREST} size="3rem" />
{/snippet}

{#snippet rules()}
	<HowToPlay />
{/snippet}

<GameShell
	title="Marchwall"
	theme={watch.theme}
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[
		{ id: 'scores', label: 'Scores', icon: 'trophy' },
		{ id: 'log', label: 'Log', icon: 'list' },
		{ id: 'players', label: 'Players', icon: 'people' }
	]}
	{panel}
	{reference}
	{crest}
	tone="plate"
	rail={false}
	onLeave={leave}
	{practice}
	{over}
	{home}
	{rules}
>
	<div class="flex min-h-0 flex-1 flex-col">
		<Stage {news} status={top} statusWidth="100%" prompt={bottom} over={discarded}>
			{#snippet fx()}<FxLayer player={fxPlayer} contained />{/snippet}
			{#snippet children(room: StageRoom)}
				<Board
					{room}
					board={pub?.board ?? []}
					followers={pub?.followers ?? []}
					spaces={draft.spaces}
					draft={draft.space}
					drawn={pub?.drawn ?? null}
					gain={draft.verdict?.gain ?? 0}
					placed={pub?.placed ?? null}
					{placer}
					{spotlit}
					ended={pub?.phase === 'finished'}
					ghost={draft.ghost}
					choices={draft.choices}
					chosen={draft.choice?.piece ?? null}
					lit={draft.choice?.feature.members ?? inspectedEarned?.members ?? shown?.members ?? null}
					beat={beat.now}
					{me}
					onspace={tapSpace}
					onspot={(p: Piece) => tapSpot(p)}
					onconfirm={() => go(buttons.confirm?.piece ?? null)}
					tally={earned}
					onfollower={(f: Follower) => (inspected = inspected === f ? null : f)}
				/>
			{/snippet}
		</Stage>
	</div>

	{#if ending && !beat.counting && !looking && !tutorial?.active}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins"
			{home}
			{again}
			look={{ label: 'Look at the map', onclick: () => (looking = true) }}
		/>
	{/if}
</GameShell>
