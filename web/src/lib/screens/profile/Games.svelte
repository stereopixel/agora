<!--
	The profile's Games: every game on your shelf. The ones you've played show how you do (wins,
	win rate, best run, your last results in order); the rest wait beside them with a practice game
	a tap away. Then your recent games and the achievements within reach. Practice games show in
	the list but don't count.
-->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { ACHIEVEMENTS } from '#lib/profile/achievements.js';
	import { counts, statsFor, type HistoryEntry } from '#lib/profile/history.js';

	interface Props {
		games: { id: GameId; name: string; expansions?: { id: string; name: string }[] }[];
		history: HistoryEntry[];
		earned: string[];
		home: string;
		onAchievements: () => void;
	}
	let { games, history, earned, home, onAchievements }: Props = $props();

	/** How many of a game's last results its row shows. */
	const FORM = 8;
	const all = $derived(
		games.map((g) => ({
			...statsFor(history, g.id),
			name: g.name,
			// newest first in the history; read left to right, oldest first
			form: history
				.filter((h) => h.game === g.id && counts(h))
				.slice(0, FORM)
				.reverse()
		}))
	);
	const played = $derived(all.filter((s) => s.played > 0).sort((a, b) => b.played - a.played));
	const unplayed = $derived(all.filter((s) => s.played === 0));
	const recent = $derived(history.slice(0, 8));
	/** Three to go for: in games you play first, then anywhere. */
	const next = $derived(
		ACHIEVEMENTS.filter((a) => !earned.includes(a.id))
			.sort((a, b) => rank(a.game) - rank(b.game))
			.slice(0, 3)
	);
	function rank(game: string | null): number {
		const at = played.findIndex((s) => s.game === game);
		return at < 0 ? (game ? 99 : 98) : at;
	}
	const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
	const expansionName = (game: string, id: string) =>
		games.find((g) => g.id === game)?.expansions?.find((x) => x.id === id)?.name ?? id;
	const when = (at: number) =>
		new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
	const RESULT = { won: 'Won', placed: 'Placed', left: 'Left early', void: 'No contest' };
	const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);
	const said = (h: HistoryEntry) =>
		h.result === 'placed' ? ordinal(h.seats[h.me]?.place ?? 0) : RESULT[h.result];
	const pct = (r: number | null) => (r === null ? '—' : `${Math.round(r * 100)}%`);
</script>

<section aria-labelledby="stats-title">
	<h2 id="stats-title" class="font-brand text-2xl font-extrabold">
		{played.length ? 'Your shelf' : 'Your shelf is waiting'}
	</h2>
	<p class="mt-1 text-sm text-ink-soft">
		{played.length
			? 'Games with other people. Practice isn’t counted.'
			: 'Finish a game with friends and your wins show up here. Learn one against bots first.'}
	</p>
	{#if played.length}
		<ul class="mt-4 grid gap-4 xl:grid-cols-2">
			{#each played as s (s.game)}
				<li class="panel flex overflow-hidden">
					<GameCover game={s.game} class="w-24 shrink-0 border-r-2 border-rule sm:w-28" />
					<div class="min-w-0 flex-1 p-4">
						<h3 class="font-brand text-xl font-extrabold">{s.name}</h3>
						<p class="mt-0.5 text-sm text-ink-soft">
							<b class="text-ink">{s.won} {s.won === 1 ? 'win' : 'wins'}</b> in {s.played}
							{s.played === 1 ? 'game' : 'games'} · {pct(s.rate)}{s.bestStreak > 1
								? ` · best run ${s.bestStreak}`
								: ''}
						</p>
						<ol class="mt-3 flex flex-wrap gap-1.5" aria-label="Last results, newest last">
							{#each s.form as h (h.id)}
								<li
									class="grid h-7 min-w-7 place-items-center rounded border-2 border-rule px-1 text-xs font-bold {h.result ===
									'won'
										? 'bg-accent text-accent-ink'
										: 'bg-surface-2 text-ink'}"
									title="{said(h)}, {when(h.at)}"
								>
									{#if h.result === 'won'}
										<Icon name="trophy" size={14} label="Won" />
									{:else}{h.result === 'placed' ? (h.seats[h.me]?.place ?? '–') : '–'}{/if}
								</li>
							{/each}
						</ol>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
	{#if unplayed.length}
		{#if played.length}<h3 class="mt-7 font-bold">Not played yet</h3>{/if}
		<ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 {played.length ? 'xl:grid-cols-4' : ''}">
			{#each unplayed as s (s.game)}
				<li>
					<a
						class="group block overflow-hidden rounded-lg border-2 border-rule bg-surface hover:bg-surface-2"
						href="/room?practice=1&game={s.game}"
					>
						<GameCover
							game={s.game}
							class="w-full border-b-2 border-rule {played.length ? 'h-20' : 'h-28'}"
						/>
						<span class="block px-3 py-2">
							<b class="block">{s.name}</b>
							<span class="text-sm text-link group-hover:underline">Practice with bots</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<div class="mt-10 grid items-start gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
	<section class="min-w-0" aria-labelledby="recent-title">
		<h2 id="recent-title" class="font-brand text-2xl font-extrabold">Recent games</h2>
		{#if recent.length}
			<ul class="panel mt-4 divide-y-2 divide-line overflow-hidden">
				{#each recent as h (h.id)}
					<li class="flex items-center gap-3 px-4 py-3">
						<GameCover
							game={h.game as GameId}
							class="size-11 shrink-0 overflow-hidden rounded border-2 border-rule"
						/>
						<span class="min-w-0 flex-1">
							<span class="flex flex-wrap items-center gap-1.5 font-bold">
								{gameName(h.game)}
								{#each h.expansions as x (x)}<ModeTag name={expansionName(h.game, x)} />{/each}
								{#if h.practice}<span class="text-sm font-medium text-ink-soft">practice</span>{/if}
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
						<span class="tag {h.result === 'won' ? 'bg-accent text-accent-ink' : ''}">
							{said(h)}
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="panel mt-4 p-5 text-ink-soft">
				No games yet. <a class="link" href="{home}#games">Open a table</a> or join one with a code.
			</p>
		{/if}
	</section>

	{#if next.length}
		<section class="min-w-0" aria-labelledby="next-title">
			<h2 id="next-title" class="font-brand text-2xl font-extrabold">Go for</h2>
			<ul class="mt-4 grid gap-3">
				{#each next as a (a.id)}
					<li class="flex items-start gap-3">
						<span
							class="grid size-10 shrink-0 place-items-center rounded-md border-2 border-dashed border-line-strong text-ink-soft"
						>
							<Icon name={a.icon} size={19} />
						</span>
						<span class="min-w-0">
							<b class="block">{a.name}</b>
							<span class="block text-sm text-ink-soft">
								{a.game ? `${gameName(a.game)}: ` : ''}{a.how}
							</span>
						</span>
					</li>
				{/each}
			</ul>
			<button class="btn-secondary mt-4 w-full" onclick={onAchievements}>All achievements</button>
		</section>
	{/if}
</div>
