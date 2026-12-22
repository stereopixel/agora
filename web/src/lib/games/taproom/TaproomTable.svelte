<!--
	A Taproom table (M16): `GameShell tone="plate"`, the market and your tavern on the board,
	`SeatPanel compact` for rivals in the rail, `TurnBar` + `PhaseTrack` for every evening step
	and answer, plus `FxLayer` and audio cues driven by public diffs.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import type { TableProps } from '../registry.js';
	import Icon from '#lib/design/Icon.svelte';
	import { earlySideMat } from '#lib/design/table/placement.svelte.js';
	import Stage from '#lib/design/table/Stage.svelte';
	import ChoiceTray from '#lib/design/table/ChoiceTray.svelte';
	import TurnBar from '#lib/design/table/TurnBar.svelte';
	import FxLayer from '#lib/fx/FxLayer.svelte';
	import { FxPlayer } from '#lib/fx/fx.svelte.js';
	import { useBed } from '#lib/audio/beds.svelte.js';
	import { sfx } from '#lib/audio/browser.svelte.js';
	import { throttle, voiceOf } from '#lib/audio/cue.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import { artRoot, provideArt } from '#lib/skins/art.js';
	import { artVars } from '#lib/skins/art-vars.svelte.js';
	import type { Action, PrivateView, PublicView } from '#lib/engine/taproom.js';
	import GameShell from '#lib/screens/GameShell.svelte';
	import Results from '#lib/screens/Results.svelte';
	import StallNotice from '../StallNotice.svelte';
	import { watchChange } from '../changes.svelte.js';
	import { useDiffNewsFeed } from '../feeds.svelte.js';
	import { useSounds } from '../sounds.svelte.js';
	import { GameTable } from '../table.svelte.js';
	import { urgency } from '../urgency.js';
	import { list, turn, wait, work, type Status } from '../watch.svelte.js';
	import { useTutorial } from '#lib/tutorial/context.svelte.js';
	import ReadCard from '../ReadCard.svelte';
	import Board from './Board.svelte';
	import CardFace from './CardFace.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import Market, { type ReadTarget } from './Market.svelte';
	import Monastery from './Monastery.svelte';
	import MyMat from './MyMat.svelte';
	import PromptMove from './PromptMove.svelte';
	import Reference from './Reference.svelte';
	import Rivals from './Rivals.svelte';
	import SidePanel from './SidePanel.svelte';
	import { RULES, TURN_TRACK } from './data.js';
	import { fxForDiff } from './fx.js';
	import { matFor } from './mat.js';
	import { newsBetween } from './news.js';
	import { paint } from './paint.js';
	import { ofType, spacesFor } from './plan.js';
	import { Planner } from './planner.svelte.js';
	import { cuesFor } from './sounds.js';
	import { eveningTrack } from './track.js';
	import { myTurnText, promptHint, type Ctx } from './words.js';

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
	artVars(() => {
		const root = artRoot('taproom', watch.art);
		return {
			'tp-floor': paint.floor(root),
			'tp-surround': paint.surround(root),
			'tp-monastery-board': paint.monasteryBoard(root),
			'tp-tavern-board': paint.tavernBoard(root),
			'tp-table-empty': paint.tableEmpty(root),
			'tp-coaster': paint.coaster(root)
		};
	});
	const { name, who, avatar } = watch;

	const snap = $derived(rs.snapshot);
	const pub = $derived(watch.pub);
	const me = $derived(snap?.me ?? rs.seat ?? 0);
	const motion = $derived(watch.motion);
	const wide = new MediaQuery('(min-width: 1024px)');
	const ultraWide = new MediaQuery('(min-width: 1580px)');
	const sideMode = $derived(earlySideMat.current);
	const moonText = $derived(pub ? (TURN_TRACK[pub.turn - 1]?.text ?? '') : '');
	const mats = $derived(pub ? pub.players.map((_, s) => matFor(pub, s)) : []);
	const others = $derived(pub ? pub.players.map((_, s) => s).filter((s) => s !== me) : []);

	const plan = new Planner({
		pub: () => pub,
		legal: () => watch.legal,
		me: () => me,
		busy: () => rs.busy,
		play: (a) => watch.play(a)
	});

	const tutorial = useTutorial();
	$effect(() => {
		if (!tutorial?.active) return;
		const snapshot = {
			selected: plan.selected,
			pick: plan.pick,
			mode: plan.mode,
			draft: plan.draft,
			choices: plan.choices
		};
		untrack(() => tutorial.reportDraft(snapshot));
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
	let reading = $state<ReadTarget | null>(null);
	let monasteryDialog = $state<HTMLDialogElement>();
	$effect(() => {
		if (!monasteryDialog) return;
		if (monastery && !monasteryDialog.open) monasteryDialog.showModal();
		else if (!monastery && monasteryDialog.open) monasteryDialog.close();
	});

	// ---- effects & sound ---------------------------------------------------------------------

	const fx = new FxPlayer((seat) =>
		seat == null ? {} : voiceOf(seat, me, pub?.players.length ?? 2)
	);
	$effect(() => () => fx.clear());
	let fxSeed = 1;

	useBed('taproom', () => false);
	useSounds<never>({ packs: [], myTurn: () => plan.myMove, view: () => null, map: () => [] });
	watchChange(
		(): PublicView | null => pub ?? null,
		(prev, now) => {
			if (!now) return;
			sfx().playAll(throttle(cuesFor(prev, now, me)));
			if (motion) {
				const calls = fxForDiff(prev, now, shown);
				if (calls.length) fx.playAll(calls, ++fxSeed);
			}
		}
	);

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
	const phases = $derived(pub ? eveningTrack(pub.phase) : []);
	const open = $derived(
		!!pub &&
			(pub.phase === 'plan' || pub.phase === 'serve') &&
			!plan.draft &&
			!plan.choices &&
			plan.selected === null &&
			plan.mode === null
	);
	const showTray = $derived(
		!!pub &&
			plan.myMove &&
			((pub.phase === 'bonus' &&
				!TURN_TRACK[pub.turn - 1]?.options &&
				ofType(plan.legal, 'freeUpgrade').length > 2) ||
				(pub.phase === 'serve' && !plan.draft && !!plan.choices?.length))
	);

	// ---- what this browser saw ---------------------------------------------------------------

	let log = $state<{ id: number; text: string }[]>([]);
	let logId = 0;
	let was: PublicView | null = null;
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
			was = p;
		});
	});
	const news = useDiffNewsFeed({
		view: () => pub ?? null,
		resetWhen: (prev, next) => next.turn < prev.turn,
		diff: (prev, next) => newsBetween(prev, next, { who })
	});

	const ending = $derived(
		pub ? watch.ending(pub.outcome ?? [], 'reported a card they did not hold') : null
	);
</script>

{#snippet panel(id: string)}
	<SidePanel {id} {watch} {log} />
{/snippet}
{#snippet notice()}<StallNotice {watch} />{/snippet}
{#snippet aid()}<Reference phase={pub?.phase} />{/snippet}
{#snippet rules()}<HowToPlay />{/snippet}
{#snippet crest()}<img src={paint.mug()} alt="" class="size-10 object-contain" />{/snippet}
{#snippet action()}
	{#if pub}<PromptMove {plan} {pub} {me} busy={rs.busy} mode="bar" />{/if}
{/snippet}
{#snippet choiceTray()}
	{#if pub}
		<ChoiceTray
			title={status.text}
			oncancel={pub.phase === 'serve' && plan.choices ? () => plan.cancel() : undefined}
		>
			<PromptMove {plan} {pub} {me} busy={rs.busy} mode="tray" />
		</ChoiceTray>
	{/if}
{/snippet}
{#snippet side()}
	<Rivals variant="rail" {watch} seats={others} {mats} viewing={shown} onlook={look} />
{/snippet}
{#snippet whatNow()}
	<TurnBar
		headline={status.text}
		{hint}
		tone={status.tone}
		seats={status.tone === 'wait' ? watch.waiting : []}
		{phases}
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
		profile={watch.publicProfile(me)}
		prompt={placement === 'bottom' ? whatNow : undefined}
	/>
{/snippet}
{#snippet monasteryCard()}
	{#if pub}
		{@const totalTurns = pub.turns ?? RULES.turns}
		<button
			type="button"
			class="monastery-card"
			data-tut="monastery-card"
			title="Evening {pub.turn} of {totalTurns}{moonText
				? ` — ${moonText}`
				: ''}. Open Monastery & Turn Track"
			onclick={() => (monastery = true)}
		>
			<span class="mc-top">
				<img class="moon-pic" src={paint.moon()} alt="" />
				<span class="mc-turn num">Evening {pub.turn}/{totalTurns}</span>
				<span class="mc-open">Monastery ↗</span>
			</span>
			{#if moonText}
				<span class="mc-bonus">{moonText}</span>
			{/if}
			<span class="mc-track">
				{#each pub.players as pl, s (s)}
					<span class="mc-seat" style="--seat-c: var(--seat-{s % 8})">
						<span class="mc-dot"></span>
						<span>{name(s)}</span>
						<b class="num">{pl.monastery}</b>
					</span>
				{/each}
			</span>
		</button>
	{/if}
{/snippet}
{#snippet matSide()}
	<div class="flex min-h-0 flex-1 flex-col gap-3">
		{@render myMat('side')}
		{#if !ultraWide.current}
			<div class="mt-auto pb-2">{@render monasteryCard()}</div>
		{/if}
	</div>
{/snippet}

<GameShell
	title="Taproom"
	subtitle={practice ? 'Practice' : rs.code}
	tone="plate"
	theme={watch.theme}
	code={!practice}
	panels={[{ id: 'log', label: 'Log', icon: 'list' }]}
	{panel}
	reference={aid}
	{rules}
	{crest}
	{side}
	mine={sideMode ? matSide : undefined}
	mineClass="w-[16rem] xl:w-[19rem] 2xl:w-[20rem]"
	railClass={sideMode ? 'w-[14rem] xl:w-[17rem] 2xl:w-[18rem]' : 'w-96 xl:w-[24rem]'}
	onLeave={leave}
	{practice}
	over={watch.over}
	{home}
>
	<div class="flex min-h-0 flex-1 flex-col">
		{#if !wide.current && pub && others.length}
			<Rivals variant="strip" {watch} seats={others} {mats} viewing={shown} onlook={look} />
		{/if}
		<Stage
			class="tp-table"
			{news}
			prompt={sideMode ? whatNow : undefined}
			tray={showTray ? choiceTray : undefined}
		>
			{#snippet children(room)}
				{#if pub}
					<div
						class="stage-scroll absolute inset-0 overflow-y-auto px-2 sm:px-4"
						style="padding-top: {room.top + 8}px; padding-bottom: {room.bottom + 10}px"
					>
						<div class="table-shell mx-auto flex w-full max-w-[1880px] flex-col gap-3">
							<Market {pub} {me} {plan} onread={(t) => (reading = t)} />
							{#if !sideMode}
								{@render monasteryCard()}
							{/if}
							<div class="table-grid" class:split={ultraWide.current}>
								<div class="board-slot">
									{#if viewing !== null}
										<div class="rival-frame" style="--rival-colour: var(--seat-{viewing % 8})">
											<div class="rival-bar">
												<span class="rival-dot" aria-hidden="true"></span>
												<span>Looking at <b>{name(viewing)}’s</b> tavern</span>
												<button type="button" class="back" onclick={() => (viewing = null)}>
													Back to yours
												</button>
											</div>
											<Board {pub} seat={shown} {me} {plan} />
										</div>
									{:else}
										<Board {pub} seat={shown} {me} {plan} />
									{/if}
								</div>
								{#if ultraWide.current}
									<div class="inline-monastery">
										<Monastery {pub} {name} compact onexpand={() => (monastery = true)} />
									</div>
								{/if}
							</div>
						</div>
					</div>
				{/if}
				<FxLayer player={fx} contained />
			{/snippet}
		</Stage>
		{#if !sideMode}{@render myMat('bottom')}{/if}
	</div>
	{#if pub}
		<dialog
			bind:this={monasteryDialog}
			class="monastery-dialog"
			aria-label="Monastery & Turn Track"
			onclose={() => (monastery = false)}
			onclick={(e) => e.target === monasteryDialog && (monastery = false)}
		>
			<div class="monastery-head">
				<h2>Monastery &amp; Turn Track</h2>
				<button
					type="button"
					class="monastery-close"
					aria-label="Close Monastery"
					onclick={() => (monastery = false)}
				>
					<Icon name="close" size={20} />
				</button>
			</div>
			<Monastery {pub} {name} />
		</dialog>
	{/if}
	{#if ending && !tutorial?.active}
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
	{#if reading}
		{@const r = reading}
		{#snippet readFace()}
			{#if r.type === 'guest'}
				<CardFace face={r.face} width={260} />
			{:else}
				<CardFace kind={r.kind} width={260} />
			{/if}
		{/snippet}
		<ReadCard
			bind:open={() => reading !== null, (v) => (reading = v ? reading : null)}
			name={r.name}
			face={readFace}
			playable={false}
		/>
	{/if}
</GameShell>

<style>
	/* The game's own setting: painted dark walnut & stone tavern surround. */
	:global(.tp-table) {
		background:
			radial-gradient(ellipse at center, rgb(0 0 0 / 0.08), rgb(0 0 0 / 0.42)),
			var(--art-tp-surround) center / 340px repeat;
		color: var(--on-plate);
	}
	.rival-frame {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100%;
		border-radius: 1rem;
		box-shadow:
			inset 0 0 0 3px var(--rival-colour),
			0 10px 28px rgb(0 0 0 / 0.45);
	}
	.rival-bar {
		position: absolute;
		top: 0.55rem;
		left: 50%;
		z-index: 15;
		translate: -50% 0;
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		gap: 0.55rem;
		padding: 0.3rem 0.65rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--rival-colour) 28%, var(--plate-fill));
		border: 2px solid var(--rival-colour);
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.5);
		font-size: 0.85rem;
		white-space: nowrap;
		color: var(--on-plate);
	}
	.rival-dot {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 999px;
		background: var(--rival-colour);
		box-shadow: 0 0 0 2px rgb(255 255 255 / 0.35);
	}
	.back {
		margin-left: auto;
		min-height: 2.75rem;
		border: 1px solid var(--plate-line);
		border-radius: 999px;
		background: var(--plate-sunk);
		padding: 0 1rem;
		font-size: 0.8125rem;
		font-weight: 700;
		color: var(--on-plate);
		cursor: pointer;
	}
	.back:hover {
		border-color: var(--rival-colour);
	}
	.monastery-dialog {
		margin: auto;
		width: min(calc(100vw - 2rem), 64rem);
		max-width: none;
		max-height: 94dvh;
		padding: 0.75rem 0.9rem 0.9rem;
		border: 1px solid var(--plate-line);
		border-radius: 1rem;
		background: var(--plate-fill);
		color: var(--on-plate);
		box-shadow: 0 20px 60px rgb(0 0 0 / 0.65);
		overflow: visible;
	}
	.monastery-dialog::backdrop {
		background: rgb(8 9 12 / 0.68);
	}
	.monastery-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 0.55rem;
	}
	.monastery-head h2 {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 750;
		color: var(--on-plate);
	}
	.monastery-close {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.6rem;
		border: 1px solid var(--plate-line);
		background: var(--plate-sunk);
		color: var(--on-plate);
		cursor: pointer;
	}
	.monastery-close:hover {
		border-color: var(--on-plate-hot);
	}
	.stage-scroll {
		display: flex;
		flex-direction: column;
	}
	.table-shell {
		flex: 1 0 auto;
	}
	.table-grid {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.9rem;
		align-items: stretch;
		min-height: 0;
	}
	.table-grid.split {
		grid-template-columns: minmax(0, 1.38fr) minmax(0, 1fr);
	}
	.board-slot,
	.inline-monastery {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
	/* Clickable Monastery & Moon card (left column on desktop, slim strip on phones) */
	.monastery-card {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		width: 100%;
		padding: 0.6rem 0.7rem;
		border-radius: 0.75rem;
		border: 1px solid rgb(214 176 106 / 0.45);
		background:
			linear-gradient(180deg, rgb(14 20 34 / 0.72), rgb(22 15 10 / 0.84)),
			var(--art-tp-monastery-board) center / cover no-repeat;
		color: #f6ecd6;
		text-align: left;
		cursor: pointer;
		transition:
			border-color 120ms ease,
			transform 120ms ease;
	}
	.monastery-card:hover {
		border-color: var(--on-plate-hot);
		transform: translateY(-1px);
	}
	.monastery-card:focus-visible {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: 2px;
	}
	.mc-top {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		width: 100%;
	}
	.moon-pic {
		height: 1.45rem;
		width: auto;
		flex: none;
	}
	.mc-turn {
		font-size: 0.875rem;
		font-weight: 800;
		color: #f6ecd6;
	}
	.mc-open {
		margin-left: auto;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--tp-gold);
	}
	.mc-bonus {
		font-size: 0.78rem;
		line-height: 1.25;
		color: #e6dcc4;
	}
	.mc-track {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin-top: 0.1rem;
	}
	.mc-seat {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: rgb(16 12 9 / 0.76);
		border: 1px solid color-mix(in srgb, var(--seat-c) 65%, transparent);
		font-size: 0.72rem;
		color: #e6dcc4;
	}
	.mc-seat b {
		color: #f6ecd6;
	}
	.mc-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--seat-c);
	}
</style>
