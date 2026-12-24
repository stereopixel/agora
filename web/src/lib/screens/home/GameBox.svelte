<!--
	One game on the shelf, drawn as a box: `wide` (cover beside the text, the featured box), `box`
	(cover on top) or `tin` (a small cover beside the name). The name opens the game's details, as
	does Rules; Open table opens a room.
-->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import { gameTime } from '#lib/engine/index.js';
	import type { HomeGame } from '../Home.svelte';

	interface Props {
		game: HomeGame;
		/** Its number on the shelf. */
		box: number;
		size: 'wide' | 'box' | 'tin';
		/** The shelf's featured box: its Open table is the accent. */
		featured?: boolean;
		class?: string;
		onHost: (game: string) => void;
		onOpen: (game: HomeGame) => void;
	}
	let { game: g, box, size, featured = false, class: cls = '', onHost, onOpen }: Props = $props();

	const seats = $derived(
		g.seats[0] === g.seats[1] ? `${g.seats[0]}P` : `${g.seats[0]}–${g.seats[1]}P`
	);
	const meta = $derived(`${seats} · ${gameTime(g.minutes)}`);
	const expansions = $derived(g.expansions?.length ?? 0);
	const badge = $derived(
		g.fresh
			? 'New'
			: featured
				? 'Featured'
				: expansions
					? `+${expansions} ${expansions === 1 ? 'expansion' : 'expansions'}`
					: g.seats[0] === 1
						? 'Plays solo'
						: null
	);
</script>

<article
	class="box-lift relative flex overflow-hidden rounded-xl border-2 border-rule bg-surface {size ===
	'wide'
		? 'flex-col sm:flex-row'
		: size === 'tin'
			? 'items-center gap-4 p-4'
			: 'flex-col'} {cls}"
>
	{#if size === 'tin'}
		<GameCover
			game={g.id}
			class="size-24 shrink-0 overflow-hidden rounded-lg border-2 border-rule"
		/>
		<div class="min-w-0 flex-1">
			<p class="stamp">Tin {String(box).padStart(2, '0')} · {meta}</p>
			<h3 class="font-brand text-lg font-extrabold">
				<button class="name text-left" onclick={() => onOpen(g)}>
					{g.name}<span class="sr-only">: details</span>
				</button>
			</h3>
			<div class="relative z-10 mt-2 flex items-center gap-2">
				<button class="btn-primary px-3 text-sm" onclick={() => onHost(g.id)}>Open table</button>
				<button class="btn-secondary px-3 text-sm" onclick={() => onOpen(g)}>Rules</button>
			</div>
		</div>
	{:else}
		<div
			class="relative shrink-0 border-rule {size === 'wide'
				? 'border-b-2 sm:w-5/12 sm:border-r-2 sm:border-b-0'
				: 'border-b-2'}"
		>
			<GameCover
				game={g.id}
				class="w-full {size === 'wide' ? 'h-56 sm:h-full sm:min-h-64' : 'h-44'}"
			/>
			{#if badge}
				<span
					class="stamp absolute top-3 left-3 -rotate-2 rounded border-2 border-rule px-2.5 py-1 {featured ||
					g.fresh
						? 'bg-accent text-accent-ink'
						: 'bg-ochre-soft text-ink'}"
				>
					{badge}
				</span>
			{/if}
		</div>
		<div class="flex flex-1 flex-col justify-between gap-4 p-5 {size === 'wide' ? 'sm:p-6' : ''}">
			<div>
				<p class="flex items-center justify-between gap-2">
					<span class="stamp text-link">Box {String(box).padStart(2, '0')} · {g.genre}</span>
					<span class="stamp shrink-0 whitespace-nowrap">{meta}</span>
				</p>
				<h3 class="mt-1 font-brand text-2xl font-extrabold">
					<button class="name text-left" onclick={() => onOpen(g)}>
						{g.name}<span class="sr-only">: details</span>
					</button>
				</h3>
				<p class="mt-2 text-sm leading-relaxed text-ink-soft">{g.blurb}</p>
			</div>
			<div class="relative z-10 flex items-center gap-2.5">
				<button
					class="{featured ? 'btn-accent' : 'btn-primary'} flex-1"
					onclick={() => onHost(g.id)}
				>
					Open table
				</button>
				<button class="btn-secondary" onclick={() => onOpen(g)}>Rules</button>
			</div>
		</div>
	{/if}
</article>

<style>
	/* the whole box opens the details: the name's button covers it */
	.name {
		min-height: 2.75rem;
	}
	.name::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	.name:focus-visible {
		outline: none;
	}
	article:has(.name:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
</style>
