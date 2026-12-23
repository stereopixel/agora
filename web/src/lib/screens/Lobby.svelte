<!--
	The table before the deal. The game's box on top (the host can swap it), then who's sitting,
	how it's set up and your look; beside them (between box and seats on phones) the table pass:
	the code to hand round, and Start, which never dead-ends: with chairs empty the host can fill
	them with bots or play with who's here. Practice tables use it too, without the code. Pure
	view: the room page and `/design` both feed it.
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
	import {
		expansionsOf,
		isGameId,
		seatsOf,
		type GameId,
		type GameInfo
	} from '#lib/engine/index.js';
	import GamePickerSheet from './GamePickerSheet.svelte';
	import GameRulebook from './GameRulebook.svelte';
	import Access from './lobby/Access.svelte';
	import Seats from './lobby/Seats.svelte';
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
		/** What that means for the player, under it. */
		connectingHint?: string;
		/** Leaving on purpose (the back arrow); without it that's a plain link home. */
		onLeave?: () => void;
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
		connectingHint,
		onLeave,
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
	/** Their link dropped (a reload, usually); their chair waits a while. */
	const away = $derived(players.filter((p) => !p.bot && !p.online));
	const missing = $derived(Math.max(0, seats - players.length));
	const humanCount = $derived(Math.max(1, players.filter((p) => !p.bot).length));
	/** With chairs empty: a table of just the people and bots here, where the game allows it. */
	const playWith = $derived(
		info && !full && players.length >= seatsOf(info, config)[0] ? players.length : null
	);
	const status = $derived.by(() => {
		if (practice) return 'The bots are seated.';
		if (away.length) return `Waiting for ${away.map((p) => p.name).join(' and ')} to come back`;
		if (full) return isHost ? 'Everyone is here.' : 'Waiting for the host to start';
		return isHost
			? `${missing} empty ${missing === 1 ? 'chair' : 'chairs'}. Pass the code round, or:`
			: `Waiting for ${missing} more`;
	});
	function goHome(e: MouseEvent) {
		if (!onLeave || e.metaKey || e.ctrlKey || e.shiftKey) return;
		e.preventDefault();
		onLeave();
	}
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
</script>

<div class="flex min-h-dvh flex-col">
	{#if connecting}
		<header class="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 md:px-6">
			<a href={home} class="btn-icon -ml-2.5" aria-label="Back to the start" onclick={goHome}>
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
				<p class="mt-4 font-brand text-2xl font-extrabold">{connecting}</p>
				<p class="mt-1.5 text-sm text-ink-soft">
					{practice
						? 'Everything stays in this browser.'
						: (connectingHint ?? 'Connecting straight to the other players.')}
				</p>
			</div>
		</main>
	{:else}
		<header class="border-b-2 border-rule bg-bg">
			<div class="mx-auto flex h-16 w-full max-w-7xl items-center gap-2.5 px-4 md:px-6">
				<a href={home} class="btn-icon -ml-2.5" aria-label="Back to the start" onclick={goHome}>
					<Icon name="back" size={22} />
				</a>
				<span class="text-[1.3rem]"><Logo markOnly /></span>
				<span class="stamp">
					{practice ? 'Practice table' : isHost ? 'Your table' : 'You’re in'}
				</span>
				{#if rulesGame}
					<button class="btn-secondary btn-sm ml-auto h-11" onclick={() => (rulesOpen = true)}>
						<Icon name="book" size={16} /> Rules
					</button>
				{:else if rulesUrl}
					<a
						href={rulesUrl}
						target="_blank"
						rel="noopener"
						class="btn-secondary btn-sm ml-auto h-11"
					>
						<Icon name="book" size={16} /> Rules
					</a>
				{/if}
			</div>
		</header>

		<main class="paper-grain flex-1">
			<div class="lobby mx-auto w-full max-w-7xl px-4 pt-6 pb-40 md:px-6 lg:pt-8 lg:pb-16">
				<section class="box panel overflow-hidden" aria-labelledby="game-title">
					{#if isGameId(game.id)}
						<GameCover
							game={game.id}
							class="h-32 w-full border-b-2 border-rule sm:h-full sm:min-h-48 sm:border-r-2 sm:border-b-0"
						/>
					{/if}
					<div class="flex min-w-0 flex-col p-5">
						<div class="flex flex-wrap items-center gap-2.5">
							<h1 id="game-title" class="font-brand text-4xl font-extrabold tracking-tight">
								{game.name}
							</h1>
							{#each expansions as x (x)}<ModeTag name={x} />{/each}
						</div>
						<p class="mt-1.5 max-w-prose text-ink-soft">{game.blurb}</p>
						<p class="mt-2 font-semibold">{details}</p>
						{#if isHost && games.length > 1 && onConfigure}
							<button class="btn-secondary mt-4 self-start" onclick={() => (pickerOpen = true)}>
								<Icon name="swap" size={17} /> Change game
							</button>
						{/if}
					</div>
				</section>

				<aside class="pass lg:sticky lg:top-6">
					<div class="panel overflow-hidden {practice ? 'max-lg:contents' : ''}">
						{#if !practice}
							<section class="bg-kraft p-5" aria-labelledby="invite-title">
								<div class="flex items-baseline justify-between gap-2">
									<h2 id="invite-title" class="font-brand text-xl font-extrabold">
										Bring your friends
									</h2>
									{#if isPrivate}
										<span class="tag"><Icon name="key" size={12} /> Private</span>
									{/if}
								</div>
								<div class="mt-3"><RoomCode {code} {invite} game={game.name} /></div>
								{#if isHost && password}
									<p class="mt-3 flex flex-wrap items-center gap-2 text-sm">
										<Icon name="key" size={15} />
										Password
										<code class="rounded border-2 border-rule bg-surface px-2 py-0.5 font-mono">
											{password}
										</code>
									</p>
								{/if}
							</section>
						{/if}
						<div class="start" class:torn={!practice}>
							<p
								class="mb-2 flex items-center justify-center gap-2 text-sm font-medium text-ink-soft"
								aria-live="polite"
							>
								{#if !isHost}
									<span
										class="size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
									></span>
								{/if}
								{status}
							</p>
							{#if isHost}
								{#if !full && !practice}
									<div class="mb-2.5 flex gap-2">
										{#if onFillBots}
											<button class="btn-secondary flex-1 px-2" onclick={onFillBots}>
												<Icon name="bot" size={17} /> Fill with bots
											</button>
										{/if}
										{#if playWith && onConfigure}
											<button
												class="btn-secondary flex-1 px-2"
												onclick={() => onConfigure({ seats: playWith })}
											>
												Play with {playWith}
											</button>
										{/if}
									</div>
								{/if}
								<button
									class="btn-accent btn-lg w-full"
									disabled={!full || away.length > 0}
									onclick={onStart}
								>
									<Icon name="play" size={18} />
									{practice ? 'Start practice' : 'Start the game'}
								</button>
							{/if}
						</div>
					</div>
					{#if !practice}
						<p class="mt-4 hidden gap-2.5 px-1 text-sm leading-relaxed text-ink-soft lg:flex">
							<Icon name="lock" size={16} class="mt-1 shrink-0" />
							Every browser shuffles and deals together, so nobody, not even the host, can see a hand
							that isn’t theirs.
						</p>
					{/if}
				</aside>

				<div class="rest grid min-w-0 gap-8">
					<Seats
						{seats}
						{players}
						{isHost}
						{practice}
						{onAddBot}
						{onRename}
						{onRemove}
						{onPlayer}
					/>
					<!-- One quiet sheet, no shadow: the players above it are what to look at. -->
					<div class="settings">
						{#if info}
							<LobbySettings
								{info}
								{seats}
								{config}
								{isHost}
								{practice}
								{humanCount}
								onConfigure={(patch) => onConfigure?.(patch)}
							/>
						{/if}
						{#if isHost && !practice && (onPassword || onLock)}
							<Access {isPrivate} {password} {locked} {onPassword} {onLock} />
						{/if}
					</div>
					{@render look?.()}
				</div>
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
		<footer class="mx-auto hidden w-full max-w-7xl px-4 py-6 text-ink-soft md:px-6 lg:block">
			{@render footer()}
		</footer>
	{/if}
</div>

<style>
	.settings {
		border: 2px solid var(--line-strong);
		border-radius: 0.75rem;
		background: var(--surface);
	}
	.settings:empty {
		display: none;
	}
	.settings > :global(section + section) {
		border-top: 2px dashed var(--line-strong);
	}
	.lobby {
		display: grid;
		align-items: start;
		gap: 1.5rem;
	}
	.box {
		display: grid;
	}
	/* Start stays under the thumb until the pass has a column of its own. */
	.start {
		position: fixed;
		inset: auto 0 0;
		z-index: 20;
		border-top: 2px solid var(--rule);
		background: var(--surface);
		padding: 0.6rem 1rem max(0.75rem, env(safe-area-inset-bottom));
	}
	@media (min-width: 640px) {
		.box {
			grid-template-columns: minmax(12rem, 2fr) 3fr;
		}
	}
	@media (min-width: 1024px) {
		.lobby {
			grid-template: 'box pass' auto 'rest pass' 1fr / minmax(0, 1fr) 21.5rem;
			gap: 2rem;
		}
		.box {
			grid-area: box;
		}
		.pass {
			grid-area: pass;
		}
		.rest {
			grid-area: rest;
		}
		.start {
			position: static;
			border: 0;
			padding: 1.1rem 1.25rem 1.25rem;
		}
		.start.torn {
			border-top: 2px dashed var(--rule);
		}
	}
</style>
