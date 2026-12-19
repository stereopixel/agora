<!--
	The room before the deal: a game-forward cover banner with live game switching (host), a
	table-setup column (live seats, options, expansions, privacy for the host; read-only rules for
	guests), and an invite + players column with inline rename and bot filling. Handles both online
	and offline Practice rooms. Pure view: the room page and `/design` both feed it.
-->
<script lang="ts" module>
	export interface LobbySeat {
		seat: number;
		name: string;
		bot: boolean;
		online: boolean;
		you: boolean;
		host: boolean;
		/** Their avatar code, from their profile. */
		avatar?: string | null;
		title?: string;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Logo from '#lib/design/Logo.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import RoomCode from '#lib/design/RoomCode.svelte';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { expansionsOf, isGameId, type GameId, type GameInfo } from '#lib/engine/index.js';
	import { MAX_NAME } from '#lib/profile/clean.js';
	import GamePickerSheet from './GamePickerSheet.svelte';
	import GameRulebook from './GameRulebook.svelte';
	import LobbySettings from './LobbySettings.svelte';

	interface Props {
		code: string;
		invite: string;
		game: { id: string; name: string; blurb: string };
		/** Full game metadata for live setup controls and read-only rules summary. */
		info?: GameInfo | null;
		/** All playable games (enables the host's "Change game" switcher when provided). */
		games?: (GameInfo & { id: GameId })[];
		/** Current table config object. */
		config?: Record<string, unknown>;
		/** The expansions this table plays ("Ashfleet"); none for the base game. */
		expansions?: string[];
		/** "4 players · first to 100 ends it". */
		details: string;
		seats: number;
		players: LobbySeat[];
		isHost: boolean;
		/** Not in the room yet: what's happening instead. */
		connecting?: string | null;
		/** Offline practice room: no invite card, bots pre-filled, one tap to start. */
		practice?: boolean;
		/** Link to the current game's rules page. */
		rulesUrl?: string;
		onAddBot?: () => void;
		onFillBots?: () => void;
		onStart?: () => void;
		onConfigure?: (next: {
			game?: GameId;
			seats?: number;
			config?: Record<string, unknown>;
		}) => void;
		onPassword?: (password: string | null) => void;
		onRename?: (name: string) => void;
		home?: string;
		/** Host of a private table: its password, to tell people joining with just the code. */
		password?: string | null;
		isPrivate?: boolean;
		/** Host: no newcomers can join. */
		locked?: boolean;
		/** Host: remove a player (or a bot) from the lobby. */
		onRemove?: (seat: number) => void;
		onLock?: (on: boolean) => void;
		/** "Your look": the skins this seat will show (the room page passes a picker). */
		look?: Snippet;
		footer?: Snippet;
		/** Tap a player: their card. */
		onPlayer?: (seat: number) => void;
	}
	let {
		code,
		invite,
		game,
		info = null,
		games = [],
		config = {},
		expansions = [],
		details,
		seats,
		players,
		isHost,
		connecting = null,
		practice = false,
		rulesUrl,
		onAddBot,
		onFillBots,
		onStart,
		onConfigure,
		onPassword,
		onRename,
		home = '/',
		password = null,
		isPrivate = false,
		locked = false,
		onRemove,
		onLock,
		look,
		footer,
		onPlayer
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const full = $derived(players.length >= seats);
	const missing = $derived(Math.max(0, seats - players.length));
	const humanCount = $derived(Math.max(1, players.filter((p) => !p.bot).length));
	const rows = $derived(
		Array.from({ length: seats }, (_, seat) => ({
			seat,
			player: players.find((p) => p.seat === seat) ?? null
		}))
	);
	/** The seat whose "Remove" is waiting for a second tap. */
	let confirming = $state<number | null>(null);
	/** The first empty seat: only it offers "Add a bot" (bots fill in order). */
	const nextEmpty = $derived(rows.find((r) => !r.player)?.seat ?? -1);
	let pickerOpen = $state(false);
	let rulesOpen = $state(false);
	const rulesGame = $derived(isGameId(game.id) ? game.id : null);
	const rulesExpansion = $derived.by(() => {
		if (!info) return null;
		const ids = expansionsOf(info, config).map((x) => x.id);
		if (!ids.length) return null;
		if (ids.length === 1) return ids[0];
		return info.combos?.find((c) => c.ids.every((id) => ids.includes(id)))?.id ?? ids[0];
	});

	/** Inline display-name editing on the player's own seat row. */
	let editingName = $state(false);
	let nameDraft = $state('');
	function startEditName(current: string) {
		nameDraft = current;
		editingName = true;
	}
	function saveName(e: SubmitEvent) {
		e.preventDefault();
		const clean = nameDraft.trim();
		editingName = false;
		if (clean) onRename?.(clean);
	}
</script>

<div class="flex min-h-dvh flex-col">
	{#if connecting}
		<header class="mx-auto flex h-16 w-full max-w-5xl items-center gap-3 px-4 sm:px-8">
			<a href={home} class="btn-icon -ml-2.5" aria-label="Back to the start">
				<Icon name="back" size={22} />
			</a>
			<span class="text-[1.35rem]"><Logo markOnly /></span>
			<span class="truncate text-sm font-medium text-ink-soft">
				{game.name}{practice ? ' · Practice' : ''}
			</span>
		</header>
		<main class="grid flex-1 place-items-center px-4 pb-24 text-center" aria-live="polite">
			<div in:fly={{ y: 8, duration: 200 * motion }}>
				<span
					class="mx-auto block size-8 animate-spin rounded-full border-[3px] border-line border-t-accent motion-reduce:animate-none"
				></span>
				<p class="mt-4 font-brand text-xl font-bold">{connecting}</p>
				<p class="mt-1.5 text-sm text-ink-soft">
					{practice
						? 'Everything stays in this browser.'
						: 'Connecting straight to the other players.'}
				</p>
			</div>
		</main>
	{:else}
		<!-- full-bleed game-forward night banner -->
		<header class="lobby-banner relative overflow-hidden bg-night text-on-night">
			{#if isGameId(game.id)}
				<div class="pointer-events-none absolute inset-0" aria-hidden="true">
					<GameCover game={game.id} class="size-full" />
				</div>
				<div class="scrim" aria-hidden="true"></div>
			{/if}
			<div class="relative z-10 mx-auto w-full max-w-5xl px-4 pt-3 pb-7 sm:px-8 sm:pt-4 sm:pb-8">
				<div class="flex items-center gap-2.5">
					<a href={home} class="banner-icon -ml-2" aria-label="Back to the start">
						<Icon name="back" size={22} />
					</a>
					<span class="text-[1.3rem] text-on-night"><Logo markOnly /></span>
					<span
						class="ml-1 inline-flex items-center gap-1.5 rounded-full bg-night/70 px-3 py-1 text-xs font-medium text-on-night ring-1 ring-white/15 backdrop-blur-sm"
					>
						{#if practice}
							<Icon name="bot" size={13} /> Practice mode
						{:else if isHost}
							<Icon name="crown" size={13} /> Hosting
						{:else}
							Guest
						{/if}
					</span>
					{#if rulesGame}
						<button type="button" class="banner-btn ml-auto" onclick={() => (rulesOpen = true)}>
							<Icon name="book" size={16} /> Rules
						</button>
					{:else if rulesUrl}
						<a href={rulesUrl} target="_blank" rel="noopener" class="banner-btn ml-auto">
							<Icon name="book" size={16} /> Rules
						</a>
					{/if}
				</div>

				<div class="mt-5 flex flex-wrap items-end justify-between gap-4">
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2.5">
							<h1 class="font-brand text-3xl font-extrabold tracking-tight sm:text-4xl">
								{game.name}
							</h1>
							{#if expansions.length}
								<span class="flex flex-wrap gap-1.5">
									{#each expansions as x (x)}<ModeTag name={x} />{/each}
								</span>
							{/if}
						</div>
						<p class="mt-1.5 text-sm text-on-night-soft sm:text-[0.9375rem]">
							{details}
							{#if practice}· Offline with bots{/if}
						</p>
					</div>

					{#if isHost && games.length > 1 && onConfigure}
						<button type="button" class="banner-btn" onclick={() => (pickerOpen = true)}>
							<Icon name="swap" size={17} /> Change game
						</button>
					{/if}
				</div>
			</div>
		</header>

		<!-- two-column workspace: setup on the left, invite + players + start on the right -->
		<main
			class="mx-auto grid w-full max-w-5xl flex-1 content-start gap-6 px-4 pt-6 pb-36 sm:px-8 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-8 md:pt-8 md:pb-16"
		>
			<!-- left column: table setup + looks -->
			<div class="order-2 space-y-6 md:order-1">
				{#if info}
					<LobbySettings
						{info}
						{seats}
						{config}
						{isHost}
						{practice}
						{humanCount}
						{isPrivate}
						{password}
						{locked}
						{rulesUrl}
						onRules={rulesGame ? () => (rulesOpen = true) : undefined}
						onConfigure={(patch) => onConfigure?.(patch)}
						{onPassword}
						{onLock}
					/>
				{/if}

				{#if look}
					<div>{@render look()}</div>
				{/if}
			</div>

			<!-- right column: invite card, players card, primary CTA -->
			<div class="order-1 space-y-6 md:order-2">
				{#if !practice}
					<section class="panel p-5 sm:p-6" aria-labelledby="invite-title">
						<div class="flex items-baseline justify-between gap-2">
							<h2 id="invite-title" class="font-brand text-lg font-bold">
								{full
									? 'Everyone is here'
									: isHost
										? 'Invite friends'
										: `Waiting for ${missing} more`}
							</h2>
							{#if isPrivate}
								<span class="tag"><Icon name="key" size={12} /> Private</span>
							{/if}
						</div>
						<div class="mt-4">
							<RoomCode {code} {invite} game={game.name} />
						</div>
						{#if isHost && password}
							<p class="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
								<Icon name="key" size={15} class="text-ink-soft" />
								<span class="text-ink-soft">Password</span>
								<code class="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-ink">
									{password}
								</code>
							</p>
						{/if}
					</section>
				{/if}

				<!-- players list -->
				<section class="panel overflow-hidden" aria-labelledby="seats-title">
					<div class="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5">
						<div class="flex items-baseline gap-2.5">
							<h2 id="seats-title" class="font-brand text-lg font-bold">Players</h2>
							<span class="text-sm text-ink-soft tabular-nums">{players.length} of {seats}</span>
						</div>
						{#if isHost && !practice && missing > 1 && onFillBots}
							<button class="btn-secondary btn-sm h-11" onclick={onFillBots}>
								<Icon name="bot" size={16} /> Fill with bots
							</button>
						{/if}
					</div>

					<ol class="divide-y divide-line">
						{#each rows as r (r.seat)}
							<li class="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5">
								{#if r.player}
									{@const p = r.player}
									<span in:fly={{ x: -8, duration: 220 * motion }} class="contents">
										<button
											class="-m-1 shrink-0 rounded-full p-1 disabled:cursor-default"
											onclick={() => onPlayer?.(r.seat)}
											aria-label="{p.name}’s card"
											disabled={!onPlayer}
										>
											<SeatChip
												seat={r.seat}
												name={p.name}
												bot={p.bot}
												online={p.bot || p.online}
												avatar={p.avatar}
											/>
										</button>

										{#if p.you && editingName}
											<form class="flex min-w-0 flex-1 items-center gap-1.5" onsubmit={saveName}>
												<label class="sr-only" for="lobby-rename">Your name</label>
												<input
													id="lobby-rename"
													class="field h-11 min-w-0 flex-1 text-sm"
													maxlength={MAX_NAME}
													autocomplete="nickname"
													bind:value={nameDraft}
												/>
												<button
													type="submit"
													class="btn-accent btn-sm h-11 shrink-0"
													aria-label="Save name"
												>
													<Icon name="check" size={16} />
												</button>
												<button
													type="button"
													class="btn-icon shrink-0"
													aria-label="Cancel"
													onclick={() => (editingName = false)}
												>
													<Icon name="close" size={16} />
												</button>
											</form>
										{:else}
											<span class="min-w-0 flex-1">
												<span class="flex items-center gap-1.5 font-medium">
													<span class="truncate">{p.name}</span>
													{#if p.you}<span class="text-ink-soft">(you)</span>{/if}
												</span>
												<span class="flex items-center gap-1 text-sm text-ink-soft">
													{#if p.host}<Icon name="crown" size={14} /> Host
													{:else if p.bot}Bot
													{:else if p.title}{p.title}
													{:else if p.online}Connected
													{:else}<span class="text-warn">Reconnecting…</span>{/if}
												</span>
											</span>
											{#if p.you && onRename && !practice}
												<button
													type="button"
													class="btn-icon"
													aria-label="Change your name"
													title="Change your name"
													onclick={() => startEditName(p.name)}
												>
													<Icon name="edit" size={17} />
												</button>
											{/if}
										{/if}
									</span>
									{#if isHost && !practice && onRemove && !p.host && !p.you}
										{#if confirming === r.seat}
											<button
												class="btn-danger btn-sm h-11"
												onclick={() => {
													confirming = null;
													onRemove(r.seat);
												}}
											>
												Remove
											</button>
										{:else}
											<button
												class="btn-icon"
												aria-label="Remove {p.name}"
												title="Remove {p.name}"
												onclick={() => (confirming = r.seat)}
											>
												<Icon name="close" size={18} />
											</button>
										{/if}
									{/if}
								{:else}
									<span
										class="grid size-10 shrink-0 place-items-center rounded-xl border-2 border-dashed border-line-strong text-ink-faint"
									>
										<Icon name="plus" size={16} />
									</span>
									<span class="flex-1 text-ink-soft">Empty seat</span>
									{#if isHost && r.seat === nextEmpty && onAddBot}
										<button class="btn-secondary btn-sm h-11" onclick={onAddBot}>
											<Icon name="bot" size={17} /> Add a bot
										</button>
									{/if}
								{/if}
							</li>
						{/each}
					</ol>
				</section>

				<!-- primary action: pinned to the bottom on phones -->
				<div
					class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:border-0 md:bg-transparent md:p-0"
				>
					{#if isHost}
						<button class="btn-accent btn-lg w-full" disabled={!full} onclick={onStart}>
							<Icon name="play" size={18} />
							{practice ? 'Start practice' : 'Start the game'}
						</button>
						<p class="mt-2 text-center text-sm text-ink-soft">
							{#if practice}
								Bots are seated and ready. Adjust any rules on the left, then deal.
							{:else if full}
								Everyone is seated and ready to deal.
							{:else}
								{missing}
								{missing === 1 ? 'seat is' : 'seats are'} empty — share the code or add bots.
							{/if}
						</p>
					{:else}
						<p
							class="flex h-13 items-center justify-center gap-2.5 rounded-2xl border border-line bg-surface text-sm font-medium text-ink-soft"
						>
							<span class="size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
							></span>
							{full ? 'Waiting for the host to start' : 'Waiting for players to join'}
						</p>
					{/if}
				</div>

				{#if !practice}
					<p class="flex items-start gap-2.5 px-1 text-xs leading-relaxed text-ink-soft">
						<Icon name="lock" size={16} class="mt-0.5 shrink-0" />
						Every browser shuffles and deals together, so nobody (not even the host) can see a hand that
						isn't theirs.
					</p>
				{/if}
			</div>
		</main>

		{#if isHost && games.length > 1 && onConfigure}
			<GamePickerSheet
				bind:open={pickerOpen}
				{games}
				current={game.id}
				{humanCount}
				onSelect={(nextGame) => onConfigure({ game: nextGame })}
			/>
		{/if}
		<GameRulebook bind:open={rulesOpen} game={rulesGame} expansion={rulesExpansion} />
	{/if}

	{#if footer}
		<footer class="mx-auto hidden w-full max-w-5xl px-4 pb-6 text-ink-soft sm:px-8 md:block">
			{@render footer()}
		</footer>
	{/if}
</div>

<style>
	.scrim {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(
				90deg,
				color-mix(in srgb, var(--night) 86%, transparent) 0%,
				color-mix(in srgb, var(--night) 64%, transparent) 48%,
				color-mix(in srgb, var(--night) 45%, transparent) 100%
			),
			linear-gradient(
				180deg,
				color-mix(in srgb, var(--night) 35%, transparent) 0%,
				color-mix(in srgb, var(--night) 78%, transparent) 100%
			);
	}
	.banner-icon {
		display: inline-grid;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		place-items: center;
		border-radius: 0.75rem;
		color: var(--on-night);
		transition: background 0.15s;
	}
	.banner-icon:hover {
		background: rgb(255 255 255 / 0.12);
	}
	.banner-btn {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.45rem;
		border-radius: 0.75rem;
		border: 1px solid rgb(255 255 255 / 0.2);
		background: color-mix(in srgb, var(--night) 70%, transparent);
		padding: 0 0.9rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--on-night);
		backdrop-filter: blur(8px);
		transition:
			background 0.15s,
			border-color 0.15s;
	}
	.banner-btn:hover {
		background: color-mix(in srgb, var(--night-2) 92%, transparent);
		border-color: rgb(255 255 255 / 0.35);
	}
</style>
