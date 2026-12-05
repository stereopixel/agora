<!--
	A Marchwall table for one seat: the board fills the stage on its countryside, the seats float
	along the top, and the drawn tile and the prompt lie along the bottom. Every answer is in the
	prompt bar. Moves are drafted on the board (a tap picks a space or a spot, the bar sends it),
	and everything shown comes from the engine snapshot.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { TableProps } from '../registry.js';
	import Prompt from '#lib/design/Prompt.svelte';
	import StagedActions from '#lib/design/StagedActions.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import Stage, { type StageRoom } from '#lib/design/table/Stage.svelte';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import PlayersPanel from '../PlayersPanel.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { useSounds } from '../sounds.svelte.js';
	import { urgency } from '../urgency.js';
	import { GameTable } from '../table.svelte.js';
	import { list, work } from '../watch.svelte.js';
	import {
		type Action,
		type Feature,
		type Event,
		type Piece,
		type PrivateView,
		type PublicView
	} from '#lib/engine/marchwall.js';
	import { barWords } from './bar.js';
	import { useBeats } from './beats.svelte.js';
	import Board from './Board.svelte';
	import DrawnTile from './DrawnTile.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Log from './Log.svelte';
	import Reference from './Reference.svelte';
	import Scores from './Scores.svelte';
	import Seats from './Seats.svelte';
	import { useDraft } from './draft.svelte.js';
	import { useKeptNews } from './kept.svelte.js';
	import { endCue } from './sounds.js';
	import { sendLabel } from './table.logic.js';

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
	const { name, who, isBot, online, avatar } = watch;

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const me = $derived(snap?.me ?? rs.seat ?? 0);
	const draft = useDraft({
		pub: () => pub,
		// kept while a move is on its way (the bar's buttons wait), so nothing on the board blinks
		legal: () => watch.legal,
		me: () => me,
		who: (s) => name(s)
	});
	const beat = useBeats({ pub: () => pub, me: () => me });
	useSounds<Event>({
		packs: [],
		myTurn: () => watch.legal.length > 0,
		view: () => pub,
		// every other event is a beat, and sounds with it
		map: (events) =>
			events.some((e) => e.kind === 'finished') && pub?.outcome ? [endCue(pub.outcome, me)] : []
	});

	const waitingNames = $derived(watch.waiting.map(name));
	/** What the bar says: the runtime's rounds in its words, otherwise the game's. */
	const status = $derived.by((): { text: string; hint: string; tone: 'turn' | 'wait' | 'work' } => {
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
	$effect(() => {
		void pub?.board.length;
		untrack(() => (shown = null));
	});

	function send() {
		const action = draft.take();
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
	/** The tile of this turn, shown beside the prompt once it is on the board. */
	const justLaid = $derived(pub?.placed != null ? pub.board[pub.placed] : null);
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
	{#if beat.counting}
		<PromptAction label="Show results" onclick={beat.skip} />
	{:else if draft.move === 'place'}
		<StagedActions
			label={draft.verdict?.gain ? `Place · +${draft.verdict.gain}` : 'Place tile'}
			disabled={!draft.space || rs.busy}
			onconfirm={send}
			onundo={draft.space ? draft.cancel : null}
			undo="cancel"
		/>
	{:else if draft.move === 'deploy'}
		<div class="flex items-center justify-end gap-2 whitespace-nowrap">
			{#if draft.choice?.open}
				<StagedActions
					label={sendLabel(draft.choice, me)}
					disabled={rs.busy}
					onconfirm={send}
					onundo={draft.cancel}
					undo="cancel"
				/>
			{/if}
			<PromptAction
				label={draft.choice?.open ? 'Skip' : 'Send no one'}
				quiet
				disabled={rs.busy}
				onclick={() => void watch.play({ kind: 'skip' })}
			/>
		</div>
	{/if}
{/snippet}

{#snippet top()}
	<Seats {seats} {me} pile={pub?.pile ?? 0} />
{/snippet}

{#snippet bottom()}
	<div class="flex items-stretch gap-2">
		<DrawnTile
			layout={pub?.drawn ?? justLaid?.tile ?? null}
			rot={pub?.drawn != null ? (draft.space?.rot ?? draft.turned) : (justLaid?.rot ?? 0)}
			onturn={draft.move === 'place' ? draft.turn : null}
		/>
		<div class="min-w-0 flex-1">
			<Prompt
				headline={status.text}
				hint={status.hint}
				tone={status.tone}
				seats={status.tone === 'wait' ? watch.waiting : []}
				big
				answers
				deciding={!!draft.move}
				urgency={urgency({
					tone: status.tone,
					busy: rs.busy,
					open: draft.move === 'place' && !draft.space
				})}
				action={draft.move || beat.counting ? action : undefined}
				notice={watch.notice ? notice : undefined}
			/>
		</div>
	</div>
{/snippet}

{#snippet discarded()}
	{#if shownDiscard}
		<div class="flex h-full items-center justify-center">
			<div class="flex items-center gap-3 rounded-2xl bg-surface p-3 text-ink shadow-float">
				<div class="w-16"><DrawnTile layout={shownDiscard.tile} rot={0} onturn={null} /></div>
				<p class="max-w-48 text-sm font-semibold">This tile fits nowhere: back in the box.</p>
			</div>
		</div>
	{/if}
{/snippet}

{#snippet aid()}
	<Reference />
{/snippet}

{#snippet rules()}
	<HowToPlay />
{/snippet}

<GameShell
	title="Marchwall"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[
		{ id: 'scores', label: 'Scores', icon: 'trophy' },
		{ id: 'log', label: 'Log', icon: 'list' },
		{ id: 'players', label: 'Players', icon: 'people' }
	]}
	{panel}
	{aid}
	onLeave={leave}
	{practice}
	{over}
	{home}
	{rules}
>
	<div class="flex min-h-0 flex-1 flex-col">
		<Stage {news} status={top} prompt={bottom} over={discarded}>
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
					choices={draft.choices}
					chosen={draft.choice?.piece ?? null}
					lit={draft.choice?.feature.members ?? shown?.members ?? null}
					beat={beat.now}
					{me}
					onspace={draft.tapSpace}
					onspot={(p: Piece) => draft.tapSpot(p)}
				/>
			{/snippet}
		</Stage>
	</div>

	{#if ending && !beat.counting}
		<Results
			headline={ending.headline}
			message={ending.message}
			tone={ending.tone}
			standings={ending.standings}
			rule="Most points wins"
			{home}
			{again}
		/>
	{/if}
</GameShell>
