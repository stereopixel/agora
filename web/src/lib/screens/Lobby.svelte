<!--
	The room before the deal: how to bring friends in (code, link, QR) and who is seated, with
	empty seats the host can fill with bots. The host's "Start" sits where a thumb reaches it on a
	phone. Pure view: the room page and the design prototype both feed it.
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
	import Icon from '#lib/design/Icon.svelte';
	import Logo from '#lib/design/Logo.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import RoomCode from '#lib/design/RoomCode.svelte';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import Switch from '#lib/design/Switch.svelte';

	interface Props {
		code: string;
		invite: string;
		game: { id: string; name: string; blurb: string };
		/** The expansions this table plays ("Ashfleet"); none for the base game. */
		expansions?: string[];
		/** "4 players · first to 100". */
		details: string;
		seats: number;
		players: LobbySeat[];
		isHost: boolean;
		/** Not in the room yet: what's happening instead. */
		connecting?: string | null;
		/** A practice table: no invite, the bots sit down by themselves. */
		practice?: boolean;
		onAddBot?: () => void;
		onStart?: () => void;
		home?: string;
		/** Host of a private table: its password, to tell people joining with just the code. */
		password?: string | null;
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
		expansions = [],
		details,
		seats,
		players,
		isHost,
		connecting = null,
		practice = false,
		onAddBot,
		onStart,
		home = '/',
		password = null,
		locked = false,
		onRemove,
		onLock,
		look,
		footer,
		onPlayer
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const full = $derived(players.length >= seats);
	const missing = $derived(seats - players.length);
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
</script>

<div class="flex min-h-dvh flex-col">
	<header class="mx-auto flex h-16 w-full max-w-5xl items-center gap-3 px-4 sm:px-8">
		<a href={home} class="btn-icon -ml-2.5" aria-label="Back to the start">
			<Icon name="back" size={22} />
		</a>
		<span class="text-[1.35rem]"><Logo markOnly /></span>
		<span class="flex min-w-0 items-center gap-2 text-sm font-medium text-ink-soft">
			<span class="truncate">{game.name}{practice ? ' · Practice' : ''}</span>
			<!-- the page's subtitle names the expansions on phones -->
			{#if expansions.length}<span class="flex gap-1 max-sm:hidden">
					{#each expansions as x (x)}<ModeTag name={x} />{/each}
				</span>{/if}
		</span>
		{#if !connecting && !practice}
			<span class="ml-auto rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-ink-soft">
				{isHost ? 'You are hosting' : 'Guest'}
			</span>
		{/if}
	</header>

	{#if connecting}
		<main class="grid flex-1 place-items-center px-4 pb-24 text-center" aria-live="polite">
			<div in:fly={{ y: 8, duration: 200 * motion }}>
				<span
					class="mx-auto block size-8 animate-spin rounded-full border-[3px] border-line border-t-accent motion-reduce:animate-none"
				></span>
				<p class="mt-4 text-lg font-semibold">{connecting}</p>
				<p class="mt-1 text-sm text-ink-soft">
					{practice
						? 'Everything stays in this browser.'
						: 'Connecting straight to the other players.'}
				</p>
			</div>
		</main>
	{:else}
		<main
			class="mx-auto grid w-full max-w-5xl flex-1 content-start gap-8 px-4 pt-4 pb-36 sm:px-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-12 md:pt-10 md:pb-16"
		>
			<!-- invite -->
			<section aria-labelledby="lobby-title">
				<h1 id="lobby-title" class="text-3xl font-semibold sm:text-4xl">
					{full
						? 'Everyone is here'
						: isHost
							? 'Invite your friends'
							: `Waiting for ${missing} more`}
				</h1>
				{#if expansions.length}
					<p class="mt-2 flex flex-wrap items-center gap-2 text-ink-soft">
						<span>{game.name}</span>{#each expansions as x (x)}<ModeTag name={x} />{/each}
					</p>
					<p class="text-ink-soft">{details}</p>
				{:else}
					<p class="mt-2 text-ink-soft">{game.name} · {details}</p>
				{/if}
				<div class="mt-6">
					<p class="label mb-2">Table code</p>
					<RoomCode {code} {invite} game={game.name} />
				</div>
				{#if password}
					<p class="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
						<Icon name="key" size={16} class="text-ink-soft" />
						<span class="text-ink-soft">Private · password</span>
						<code class="rounded-md bg-surface-2 px-2 py-0.5 font-mono">{password}</code>
					</p>
					<p class="mt-1 text-xs text-ink-soft">
						The invite link and QR code carry it. Anyone with just the code needs it too.
					</p>
				{/if}
				<p class="mt-6 flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
					<Icon name="lock" size={18} class="mt-0.5" />
					Every browser shuffles and deals together, so nobody (not even the host) can see a hand that
					isn't theirs.
				</p>
			</section>

			<!-- seats -->
			<section aria-labelledby="seats-title">
				<div class="flex items-baseline justify-between">
					<h2 id="seats-title" class="text-lg font-semibold">Players</h2>
					<span class="text-sm text-ink-soft tabular-nums">{players.length} of {seats}</span>
				</div>
				{#if isHost && onLock && !practice}
					<Switch
						class="mt-2"
						checked={locked}
						label="Lock the table"
						hint="Nobody new can join. Players already here can still reconnect."
						onchange={onLock}
					/>
				{/if}
				<ol class="panel mt-3 divide-y divide-line overflow-hidden">
					{#each rows as r (r.seat)}
						<li class="flex min-h-16 items-center gap-3 px-4 py-3">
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
								</span>
								{#if isHost && onRemove && !p.host && !p.you}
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

				{#if look}
					<div class="mt-4">{@render look()}</div>
				{/if}

				<!-- the next step: pinned to the bottom on phones -->
				<div
					class="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md md:static md:mt-4 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none"
				>
					{#if isHost}
						<button class="btn-primary btn-lg w-full" disabled={!full} onclick={onStart}>
							Start the game
						</button>
						<p class="mt-2 text-center text-sm text-ink-soft">
							{full
								? 'Everyone is seated.'
								: `${missing} ${missing === 1 ? 'seat is' : 'seats are'} empty: share the code or add bots.`}
						</p>
					{:else}
						<p
							class="flex h-13 items-center justify-center gap-2.5 rounded-2xl bg-surface-2 text-sm font-medium text-ink-soft"
						>
							<span class="size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none"
							></span>
							{full ? 'Waiting for the host to start' : 'Waiting for players to join'}
						</p>
					{/if}
				</div>
			</section>
		</main>
	{/if}
	{#if footer}
		<footer class="mx-auto hidden w-full max-w-5xl px-4 pb-6 text-ink-soft sm:px-8 md:block">
			{@render footer()}
		</footer>
	{/if}
</div>
