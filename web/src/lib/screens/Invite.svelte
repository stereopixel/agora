<!--
	Where an invite link or typed table code lands: fetches live table details from the host
	before taking a seat, displays a game-forward invitation card, collects the player's name (and
	password if private without `#pw=`), and sends them to `/room`. Pure view: the join page and
	the design prototype feed it.
-->
<script lang="ts" module>
	import type { GameId } from '#lib/engine/index.js';

	export interface InviteGame {
		id: GameId;
		name: string;
		blurb: string;
		time: string;
		/** "4 players · first to 100 ends it". */
		details: string;
		expansions: string[];
		/** Its rules page. */
		rules: string;
		hostName: string;
		seated: number;
		seats: number;
		started: boolean;
		full: boolean;
		locked: boolean;
		private: boolean;
	}

	export type InviteStatus = 'loading' | 'ready' | 'not-found' | 'error';
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';
	import { MAX_NAME } from '#lib/profile/clean.js';
	import { MAX_PASSWORD } from '#lib/protocol/messages.js';
	import GameRulebook from './GameRulebook.svelte';

	interface Props {
		code: string;
		status?: InviteStatus;
		game?: InviteGame | null;
		/** Error headline/body when `status` is `'error'` or `'not-found'`. */
		error?: string | null;
		/** True when the table is private and the URL fragment had no password. */
		needsPassword?: boolean;
		/** The player's saved name, if any. */
		name?: string;
		onJoin: (name: string, password?: string) => void;
		onRetry?: () => void;
		home?: string;
		footer?: Snippet;
	}
	let {
		code,
		status = 'ready',
		game = null,
		error = null,
		needsPassword = false,
		name: saved = '',
		onJoin,
		onRetry,
		home = '/',
		footer
	}: Props = $props();

	let name = $state(untrack(() => saved));
	let password = $state('');
	let joining = $state(false);
	let rulesOpen = $state(false);

	const blocked = $derived.by(() => {
		if (!game) return null;
		if (game.started)
			return {
				icon: 'play' as const,
				title: 'This game has already started',
				body: 'New players cannot join once cards have been dealt.'
			};
		if (game.locked)
			return {
				icon: 'lock' as const,
				title: 'This table is locked',
				body: 'The host has paused new arrivals. Ask them to unlock it if you were meant to join.'
			};
		if (game.full)
			return {
				icon: 'users' as const,
				title: `This table is full (${game.seated} of ${game.seats})`,
				body: 'Every seat is taken right now. If a seat opens up, this page updates automatically.'
			};
		return null;
	});

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (blocked) return;
		joining = true;
		onJoin(name.trim(), needsPassword ? password.trim() : undefined);
	}
</script>

<div class="flex min-h-dvh flex-col">
	<AppHeader {home} />

	<main class="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 pt-2 pb-16 sm:pt-6">
		{#if status === 'loading'}
			<div class="panel p-8 text-center shadow-card" aria-live="polite">
				<span
					class="mx-auto block size-8 animate-spin rounded-full border-[3px] border-line border-t-accent motion-reduce:animate-none"
				></span>
				<p class="mt-4 font-brand text-xl font-bold">Finding table {code}</p>
				<p class="mt-1.5 text-sm text-ink-soft">Connecting to the host for live game details…</p>
				<div class="mt-6">
					<a href={home} class="btn-ghost">Cancel</a>
				</div>
			</div>
		{:else if status === 'not-found' || status === 'error'}
			<div class="panel p-7 text-center shadow-card" aria-live="polite">
				<span
					class="mx-auto grid size-12 place-items-center rounded-2xl bg-danger-soft text-danger"
				>
					<Icon name="alert" size={24} />
				</span>
				<h1 class="mt-4 font-brand text-2xl font-bold">
					{status === 'not-found' ? `No table found for ${code}` : "Couldn't reach the table"}
				</h1>
				<p class="mt-2 text-[0.9375rem] leading-relaxed text-ink-soft">
					{error ||
						`Nobody is hosting ${code} right now. Double-check the code or ask the host if the room is still open.`}
				</p>
				<div class="mt-6 flex flex-wrap justify-center gap-2.5">
					{#if onRetry}
						<button class="btn-primary" onclick={onRetry}>
							<Icon name="refresh" size={18} /> Try again
						</button>
					{/if}
					<a href={home} class="btn-secondary">Back to home</a>
				</div>
				{#if status === 'error'}
					<p class="mt-4 text-sm">
						<a href="/network" class="link inline-flex min-h-11 items-center">
							Test your connection
						</a>
					</p>
				{/if}
			</div>
		{:else if game}
			<div class="panel overflow-hidden">
				<GameCover game={game.id} class="h-36 w-full border-b-2 border-rule sm:h-36" />
				<div class="border-b-2 border-dashed border-rule bg-kraft p-5 sm:p-6">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="stamp">{game.hostName} invited you to play</span>
						<span class="stamp rounded border-2 border-rule bg-surface px-2 py-0.5 text-ink">
							{code}
						</span>
					</div>
					<h1 class="mt-2 font-brand text-4xl font-extrabold tracking-tight">{game.name}</h1>
					<div class="mt-2 flex flex-wrap items-center gap-1.5">
						<span class="tag">
							<Icon name="users" size={13} />{game.seated} of {game.seats} seated
						</span>
						{#each game.expansions as x (x)}<ModeTag name={x} />{/each}
					</div>
				</div>

				<!-- live table details & join form -->
				<div class="p-5 sm:p-6">
					<div class="flex flex-wrap items-center gap-2 text-sm">
						<span class="tag"><Icon name="clock" size={13} />{game.time}</span>
						{#if game.private}
							<span class="tag"><Icon name="key" size={13} />Private table</span>
						{/if}
						<span class="text-ink-soft">{game.details}</span>
					</div>

					<p class="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{game.blurb}</p>

					<button
						type="button"
						onclick={() => (rulesOpen = true)}
						class="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-link hover:underline"
					>
						<Icon name="book" size={17} /> How to play {game.name}
					</button>

					<div class="mt-4 border-t-2 border-line pt-5">
						{#if blocked}
							<div class="flex items-start gap-3 rounded-lg border-2 border-rule bg-surface-2 p-4">
								<span class="mt-0.5 text-ink-soft">
									<Icon name={blocked.icon} size={20} />
								</span>
								<div class="min-w-0">
									<p class="font-semibold">{blocked.title}</p>
									<p class="mt-1 text-sm text-ink-soft">{blocked.body}</p>
								</div>
							</div>
							<div class="mt-4">
								<a href={home} class="btn-secondary w-full">Back to home</a>
							</div>
						{:else}
							<form class="flex flex-col gap-3.5" onsubmit={submit}>
								<label class="flex flex-col gap-1.5">
									<span class="label">Your name</span>
									<input
										class="field h-12"
										placeholder="Player"
										maxlength={MAX_NAME}
										autocomplete="nickname"
										bind:value={name}
									/>
								</label>
								{#if needsPassword}
									<label class="flex flex-col gap-1.5">
										<span class="label">Table password</span>
										<input
											id="join-password"
											class="field h-12 font-mono"
											placeholder="Ask the host for the password"
											maxlength={MAX_PASSWORD}
											autocomplete="off"
											spellcheck="false"
											required
											bind:value={password}
										/>
									</label>
								{/if}
								<button class="btn-accent btn-lg mt-1 w-full" type="submit" disabled={joining}>
									{joining ? 'Joining…' : 'Take a seat'}
									<Icon name="arrow-right" size={18} />
								</button>
							</form>
						{/if}
					</div>
				</div>
			</div>

			<p class="mt-4 text-center text-sm text-ink-soft">No account needed, nothing to install.</p>
		{/if}
	</main>

	<footer class="mx-auto w-full max-w-5xl px-4 sm:px-8">
		<SiteFooter class="border-t border-line py-6">{@render footer?.()}</SiteFooter>
	</footer>
</div>

<GameRulebook bind:open={rulesOpen} game={game?.id ?? null} />
