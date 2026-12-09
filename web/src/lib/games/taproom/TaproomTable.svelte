<!--
	A Taproom table for one seat: the market and your tavern on the board, your mat (dice and what
	a turn offers) in a column beside it or below it, the others' mats in the rail (or a strip),
	and one prompt bar for every answer. Everything you can do comes from the engine's legal
	moves; moves that spend things wait for one confirm (`prefs.confirmMoves`).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { TableProps } from '../registry.js';
	import Prompt from '#lib/design/Prompt.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import { earlySideMat } from '#lib/design/table/placement.svelte.js';
	import Stage from '#lib/design/table/Stage.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { News } from '../news.svelte.js';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import Board from './Board.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Market from './Market.svelte';
	import Monastery from './Monastery.svelte';
	import MyMat from './MyMat.svelte';
	import PromptMove from './PromptMove.svelte';
	import Reference from './Reference.svelte';
	import Rivals from './Rivals.svelte';
	import SidePanel from './SidePanel.svelte';
	import { matFor } from './mat.js';
	import { newsBetween } from './news.js';
	import { spacesFor } from './plan.js';
	import { Planner } from './planner.svelte.js';
	import { myTurnText, promptHint, promptSteps, type Ctx } from './words.js';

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
	const { name, who, avatar } = watch;

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const me = $derived(snap?.me ?? rs.seat ?? 0);
	const wide = new MediaQuery('(min-width: 1024px)');
	const sideMode = $derived(earlySideMat.current);
	const mats = $derived(pub ? pub.players.map((_, s) => matFor(pub, s)) : []);
	const others = $derived(pub ? pub.players.map((_, s) => s).filter((s) => s !== me) : []);

	const plan = new Planner({
		pub: () => pub,
		legal: () => watch.legal,
		me: () => me,
		busy: () => rs.busy,
		play: (a) => watch.play(a)
	});

	/** Whose tavern is on the board: yours, or one you tapped to look at. */
	let viewing = $state<number | null>(null);
	const shown = $derived(viewing ?? me);
	const look = (seat: number) => (viewing = seat === me || viewing === seat ? null : seat);

	// A new phase or evening starts afresh: nothing picked up, no mode, back to your own tavern.
	const key = $derived(pub ? `${pub.turn}:${pub.phase}:${pub.round}` : '');
	$effect(() => {
		void key;
		untrack(() => {
			plan.clear();
			viewing = null;
		});
	});

	let monastery = $state(false);
	let marketH = $state(0);

	// ---- what to say -------------------------------------------------------------------------

	const waitingNames = $derived(watch.waiting.map(name));
	const ctx = $derived<Ctx | null>(
		pub
			? {
					pub,
					me,
					busy: rs.busy,
					mode: plan.mode,
					staged: !!plan.draft || !!plan.choices,
					holding: plan.selected !== null,
					stuck: plan.selected !== null && spacesFor(plan.legal, plan.selected).length === 0,
					picked: plan.pick !== null,
					myMove: plan.myMove,
					name
				}
			: null
	);
	const status = $derived.by((): Status => {
		const shared = watch.activityStatus(!!pub, {
			setup: 'Setting up',
			shuffling: 'Shuffling decks',
			revealing: 'Turning cards over',
			drawing: 'Rolling the dice'
		});
		if (shared || !pub || !ctx) return shared ?? work('Setting up the table');
		if (pub.phase === 'over' || pub.phase === 'scoring') return wait('Counting the points');
		if (plan.myMove) return turn(myTurnText(ctx));
		return wait(waitingNames.length ? `${list(waitingNames)} to act` : '…');
	});
	const hint = $derived(ctx ? promptHint(ctx) : '');
	const steps = $derived(pub ? promptSteps(pub) : []);
	const open = $derived(
		!!pub &&
			(pub.phase === 'plan' || pub.phase === 'serve') &&
			!plan.draft &&
			!plan.choices &&
			plan.selected === null &&
			plan.mode === null
	);

	// ---- what this browser saw ---------------------------------------------------------------

	let log = $state<{ id: number; text: string }[]>([]);
	let logId = 0;
	let was: PublicView | null = null;
	const news = new News();
	const flips = (p: PublicView['players'][number]) => p.upgraded.filter(Boolean).length;
	$effect(() => {
		const p = pub;
		if (!p) return;
		untrack(() => {
			const note = (text: string) => (log = [{ id: ++logId, text }, ...log].slice(0, 80));
			if (p.turn > (was?.turn ?? 0)) note(`Evening ${p.turn}: ${name(p.start)} holds the mug.`);
			if (was)
				p.players.forEach((q, s) => {
					if (flips(q) > flips(was!.players[s])) note(`${who(s)} flipped a tile.`);
				});
			if (prefs.keepNews) {
				const n = newsBetween(was, p, { who });
				if (n) news.add(n);
			}
			was = p;
		});
	});
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	const ending = $derived(
		pub ? watch.ending(pub.outcome ?? [], 'reported a card they did not hold') : null
	);
</script>

{#snippet panel(id: string)}
	<SidePanel {id} {watch} {log} {me} />
{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet aid()}<Reference />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet action()}
	{#if pub}<PromptMove {plan} {pub} {me} busy={rs.busy} />{/if}
{/snippet}
{#snippet side()}
	<Rivals variant="rail" {watch} seats={others} {mats} viewing={shown} onlook={look} />
{/snippet}
{#snippet whatNow()}
	<Prompt
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={status.tone === 'wait' ? watch.waiting : []}
		{steps}
		big
		answers
		deciding={!!plan.choices || !!plan.draft}
		urgency={urgency({ tone: status.tone, busy: rs.busy, open })}
		{action}
		notice={watch.notice ? notice : undefined}
	/>
{/snippet}
{#snippet myMat(placement: 'bottom' | 'side')}
	<MyMat
		{placement}
		{plan}
		{pub}
		{me}
		mat={mats[me] ?? null}
		name={name(me)}
		avatar={avatar(me)}
		prompt={placement === 'bottom' ? whatNow : undefined}
	/>
{/snippet}
{#snippet matSide()}{@render myMat('side')}{/snippet}

<GameShell
	title="Taproom"
	subtitle={practice ? 'Practice' : rs.code}
	code={!practice}
	panels={[
		{ id: 'log', label: 'Log', icon: 'list' },
		{ id: 'scores', label: 'Scores', icon: 'trophy' },
		{ id: 'players', label: 'Players', icon: 'users' }
	]}
	{panel}
	{aid}
	{rules}
	{side}
	mine={sideMode ? matSide : undefined}
	mineClass="w-[16.5rem] xl:w-[22rem] 2xl:w-[24rem]"
	railClass={sideMode ? 'w-[13rem] xl:w-72 2xl:w-80' : 'w-96 xl:w-[26rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="flex min-h-0 flex-1 flex-col">
		{#if !wide.current && pub && others.length}
			<Rivals variant="strip" {watch} seats={others} {mats} viewing={shown} onlook={look} />
		{/if}
		<Stage class="tp-table" {news} prompt={sideMode ? whatNow : undefined}>
			{#snippet children(room)}
				{#if pub}
					<div
						class="absolute inset-0 overflow-y-auto px-2 sm:px-4"
						style="padding-top: {room.top + 8}px; padding-bottom: {room.bottom + 8}px"
					>
						<div class="mx-auto flex max-w-5xl flex-col gap-3">
							<div bind:clientHeight={marketH}>
								<Market {pub} {me} {plan} onmonastery={() => (monastery = true)} />
							</div>
							{#if viewing !== null}
								<button type="button" class="back" onclick={() => (viewing = null)}>
									Looking at {name(viewing)}’s tavern. Back to yours
								</button>
							{/if}
							<Board
								{pub}
								seat={shown}
								{me}
								{plan}
								height={room.h - room.top - room.bottom - marketH - 40}
							/>
						</div>
					</div>
				{/if}
			{/snippet}
		</Stage>
		{#if !sideMode}{@render myMat('bottom')}{/if}
	</div>
	{#if pub}
		<Sheet bind:open={monastery} title="Monastery" variant="side">
			<Monastery {pub} {name} />
		</Sheet>
	{/if}
	{#if ending}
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

<style>
	/* The game's own setting: a tavern room, walnut wall over a plank floor. */
	:global(.tp-table) {
		background:
			repeating-linear-gradient(90deg, rgb(0 0 0 / 0.14) 0 2px, transparent 2px 120px),
			linear-gradient(
				180deg,
				var(--tp-wall) 0,
				var(--tp-wall-2) 18%,
				var(--tp-floor) 18.1%,
				var(--tp-floor-2)
			);
		color: var(--tp-paper);
	}
	.back {
		align-self: center;
		min-height: 2.75rem;
		border: 0;
		border-radius: 999px;
		background: rgb(20 12 7 / 0.72);
		padding: 0 1rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--tp-paper);
		cursor: pointer;
	}
</style>
