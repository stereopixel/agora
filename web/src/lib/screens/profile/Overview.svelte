<!--
	The profile's Overview: the games you play most (played, won, win rate, best run) and your
	recent games. Practice games show in the list but don't count.
-->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import GameCover from '#lib/design/GameCover.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { statsFor, type HistoryEntry } from '#lib/profile/history.js';

	interface Props {
		games: { id: GameId; name: string; expansions?: { id: string; name: string }[] }[];
		history: HistoryEntry[];
		/** Where "Find a game" goes when nothing has been played yet. */
		home: string;
	}
	let { games, history, home }: Props = $props();

	const stats = $derived(
		games
			.map((g) => ({ ...statsFor(history, g.id), name: g.name }))
			.filter((s) => s.played > 0)
			.sort((a, b) => b.played - a.played)
	);
	const recent = $derived(history.slice(0, 8));
	const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
	const expansionName = (game: string, id: string) =>
		games.find((g) => g.id === game)?.expansions?.find((x) => x.id === id)?.name ?? id;
	const when = (at: number) =>
		new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
	const RESULT = { won: 'Won', placed: 'Placed', left: 'Left early', void: 'No contest' };
	const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
	const pct = (r: number | null) => (r === null ? '—' : `${Math.round(r * 100)}%`);
</script>

<div class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
	<section class="min-w-0" aria-labelledby="stats-title">
		<h2 id="stats-title" class="font-brand text-xl font-semibold">Your games</h2>
		{#if stats.length}
			<p class="mt-1 text-sm text-ink-soft">Games with other people. Practice isn’t counted.</p>
			<ul class="mt-4 grid gap-3 sm:grid-cols-2">
				{#each stats as s (s.game)}
					<li class="panel flex gap-3 overflow-hidden p-3">
						<GameCover game={s.game} class="h-24 w-20 shrink-0 rounded-xl" />
						<div class="min-w-0 flex-1">
							<p class="truncate font-semibold">{s.name}</p>
							<dl class="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
								<div>
									<dt class="text-ink-soft">Played</dt>
									<dd class="text-lg font-semibold tabular-nums">{s.played}</dd>
								</div>
								<div>
									<dt class="text-ink-soft">Won</dt>
									<dd class="text-lg font-semibold tabular-nums">{s.won}</dd>
								</div>
								<div>
									<dt class="text-ink-soft">Win rate</dt>
									<dd class="font-medium tabular-nums">{pct(s.rate)}</dd>
								</div>
								<div>
									<dt class="text-ink-soft">Best run</dt>
									<dd class="font-medium tabular-nums">{s.bestStreak}</dd>
								</div>
							</dl>
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<div class="panel mt-4 grid place-items-center gap-3 p-8 text-center">
				<p class="text-ink-soft">Finish a game with friends and it shows up here.</p>
				<a class="btn-primary" href={home}>Find a game</a>
			</div>
		{/if}
	</section>

	<section class="min-w-0" aria-labelledby="recent-title">
		<h2 id="recent-title" class="font-brand text-xl font-semibold">Recent games</h2>
		{#if recent.length}
			<ul class="panel mt-4 divide-y divide-line overflow-hidden">
				{#each recent as h (h.id)}
					{@const me = h.seats[h.me]}
					<li class="flex items-center gap-3 px-4 py-3">
						<span class="size-2.5 shrink-0 rounded-full" style="background: var(--game-{h.game})"
						></span>
						<span class="min-w-0 flex-1">
							<span class="flex items-center gap-1.5 font-medium">
								{gameName(h.game)}{h.practice ? ' · practice' : ''}
								{#each h.expansions as x (x)}<ModeTag name={expansionName(h.game, x)} />{/each}
							</span>
							<span class="block truncate text-sm text-ink-soft">
								{when(h.at)} · with {h.seats
									.filter((_, i) => i !== h.me)
									.map((s) => s.name)
									.join(', ')}
							</span>
						</span>
						<span class="hidden -space-x-1.5 sm:flex">
							{#each h.seats.filter((_, i) => i !== h.me).slice(0, 4) as s, i (i)}
								<Avatar code={s.avatar} name={s.name} size={24} />
							{/each}
						</span>
						<span class="tag {h.result === 'won' ? 'bg-accent-soft font-semibold text-ink' : ''}">
							{h.result === 'placed' ? ordinal(me?.place ?? 0) : RESULT[h.result]}
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-4 text-sm text-ink-soft">No games yet.</p>
		{/if}
	</section>
</div>
