<!--
	The slip pinned over the hero's photo: your unfinished games to get back to (or forget), or,
	with none, a practice table per game to start one with bots.
-->
<script lang="ts">
	import type { HomeGame, Ongoing } from '../Home.svelte';

	interface Props {
		ongoing: Ongoing[];
		games: HomeGame[];
		onPractice: (game: string) => void;
		onForget?: (code: string) => void;
	}
	let { ongoing, games, onPractice, onForget }: Props = $props();
	const gameName = (id: string) => games.find((g) => g.id === id)?.name ?? id;
	const row =
		'flex min-h-11 w-full items-center justify-between gap-2 rounded px-1.5 text-left text-sm hover:bg-kraft/60';
</script>

<div class="panel rounded-lg p-3.5">
	<p
		class="mb-2 flex items-center justify-between gap-2 border-b border-dashed border-line-strong pb-1.5"
	>
		{#if ongoing.length}
			<span class="stamp text-ink">Your tables</span>
			<span class="stamp text-accent">{ongoing.length} open</span>
		{:else}
			<span class="stamp text-ink">Quick practice</span>
			<span class="stamp">You and bots</span>
		{/if}
	</p>
	<ul class="grid gap-0.5">
		{#if ongoing.length}
			{#each ongoing as r (r.code)}
				<li class="flex items-center gap-1">
					<a class={row} href="/room?{r.practice ? 'practice=1&' : ''}code={r.code}&game={r.game}">
						<span class="font-bold">
							{gameName(r.game)}
							<span class="font-normal text-ink-soft">
								{r.practice ? 'practice' : 'still going'}
							</span>
						</span>
						<span class="font-mono font-bold text-link underline">
							{r.practice ? 'Rejoin' : r.code}<span class="sr-only">: rejoin</span>
						</span>
					</a>
					{#if onForget}
						<button
							class="btn-ghost btn-sm h-11 shrink-0 px-2"
							onclick={() => onForget(r.code)}
							aria-label="Forget the {gameName(r.game)} game"
							title="Forget"
						>
							Forget
						</button>
					{/if}
				</li>
			{/each}
		{:else}
			{#each games.slice(0, 3) as g (g.id)}
				<li>
					<button class={row} onclick={() => onPractice(g.id)}>
						<span class="font-bold">{g.name}</span>
						<span class="font-mono font-bold text-link underline">Practice</span>
					</button>
				</li>
			{/each}
		{/if}
	</ul>
</div>
