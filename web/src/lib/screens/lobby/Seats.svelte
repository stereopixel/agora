<!--
	Who's at the table before the deal: a framed table top, set apart from the settings under it, with
	a place card per seat in its colour. Yours renames in
	place; the host seats a bot in the next empty chair and can take anyone out (a second tap
	confirms).
-->
<script lang="ts">
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from '#lib/design/Icon.svelte';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import { MAX_NAME } from '#lib/profile/clean.js';
	import type { LobbySeat } from '../Lobby.svelte';

	interface Props {
		seats: number;
		players: LobbySeat[];
		isHost: boolean;
		practice: boolean;
		onAddBot?: () => void;
		onRename?: (name: string) => void;
		onRemove?: (seat: number) => void;
		onPlayer?: (seat: number) => void;
	}
	let { seats, players, isHost, practice, onAddBot, onRename, onRemove, onPlayer }: Props =
		$props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const rows = $derived(
		Array.from({ length: seats }, (_, seat) => ({
			seat,
			p: players.find((p) => p.seat === seat) ?? null
		}))
	);
	/** The first empty seat: only it offers "Add a bot" (bots fill in order). */
	const nextEmpty = $derived(rows.find((r) => !r.p)?.seat ?? -1);
	/** The seat whose "Remove" is waiting for a second tap. */
	let confirming = $state<number | null>(null);

	let editing = $state(false);
	let draft = $state('');
	function save(e: SubmitEvent) {
		e.preventDefault();
		const clean = draft.trim();
		editing = false;
		if (clean) onRename?.(clean);
	}
</script>

<section class="tabletop" aria-labelledby="seats-title">
	<header class="flex items-center justify-between gap-3 border-b-2 border-rule px-4 py-3 sm:px-5">
		<h2 id="seats-title" class="font-brand text-2xl font-extrabold">At the table</h2>
		<span class="flex items-center gap-2.5">
			<span class="flex gap-1" aria-hidden="true">
				{#each rows as r (r.seat)}
					<span
						class="size-3 rounded-full border-2 border-rule"
						style:background={r.p ? seatVar(r.seat) : undefined}
					></span>
				{/each}
			</span>
			<span class="stamp text-ink">{players.length} of {seats}</span>
		</span>
	</header>
	<ol class="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
		{#each rows as r (r.seat)}
			<li class="place" class:taken={r.p} style="--seat: {seatVar(r.seat)}">
				{#if r.p}
					{@const p = r.p}
					<span in:fly={{ y: 6, duration: 220 * motion }} class="contents">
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
						{#if p.you && editing}
							<form class="flex min-w-0 flex-1 items-center gap-1.5" onsubmit={save}>
								<label class="sr-only" for="lobby-rename">Your name</label>
								<input
									id="lobby-rename"
									class="field h-11 min-w-0 flex-1 text-sm"
									maxlength={MAX_NAME}
									autocomplete="nickname"
									bind:value={draft}
								/>
								<button class="btn-primary btn-sm h-11 shrink-0" aria-label="Save name">
									<Icon name="check" size={16} />
								</button>
								<button
									type="button"
									class="btn-icon shrink-0"
									aria-label="Cancel"
									onclick={() => (editing = false)}
								>
									<Icon name="close" size={16} />
								</button>
							</form>
						{:else}
							<span class="min-w-0 flex-1">
								<span class="flex items-center gap-1.5 font-bold">
									<span class="truncate">{p.name}</span>
									{#if p.you}<span class="font-medium text-ink-soft">(you)</span>{/if}
								</span>
								<span class="flex items-center gap-1 truncate text-sm text-ink-soft">
									{#if !p.bot && !p.online}<span class="text-warn">Reconnecting…</span>
									{:else if p.host}<Icon name="crown" size={14} /> Host
									{:else if p.bot}Bot
									{:else if p.title}{p.title}
									{:else}Ready{/if}
								</span>
							</span>
							{#if p.you && onRename && !practice}
								<button
									class="btn-icon shrink-0"
									aria-label="Change your name"
									title="Change your name"
									onclick={() => {
										draft = p.name;
										editing = true;
									}}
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
								class="btn-icon shrink-0"
								aria-label="Remove {p.name}"
								title="Remove {p.name}"
								onclick={() => (confirming = r.seat)}
							>
								<Icon name="close" size={18} />
							</button>
						{/if}
					{/if}
				{:else}
					<span class="flex-1 pl-1 text-ink-soft">Empty chair</span>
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

<style>
	.tabletop {
		overflow: hidden;
		border: 2px solid var(--rule);
		border-radius: 0.75rem;
		background: var(--kraft);
		box-shadow: 5px 5px 0 var(--shadow-ink);
	}
	.place {
		display: flex;
		min-height: 4.5rem;
		align-items: center;
		gap: 0.75rem;
		padding: 0.6rem 0.75rem 0.6rem 1rem;
		border: 2px dashed var(--line-strong);
		border-radius: 0.5rem;
	}
	.taken {
		border: 2px solid var(--rule);
		background: linear-gradient(90deg, var(--seat) 0.4rem, var(--surface) 0.4rem);
		padding-left: 1.15rem;
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
</style>
