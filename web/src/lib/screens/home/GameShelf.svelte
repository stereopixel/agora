<!-- The games on offer, each a box on the shelf. -->
<script lang="ts">
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import type { HomeGame } from '../Home.svelte';

	interface Props {
		games: HomeGame[];
		onHost: (game: string) => void;
		onPractice: (game: string) => void;
	}
	let { games, onHost, onPractice }: Props = $props();

	const players = (s: [number, number]) => (s[0] === s[1] ? `${s[0]} players` : `${s[0]}–${s[1]}`);
</script>

<section class="py-12" aria-labelledby="games-title">
	<h2 id="games-title" class="text-2xl font-semibold">Games</h2>
	<p class="mt-1 text-sm text-ink-soft">Take one off the shelf.</p>
	<ul class="mt-6 grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
		{#each games as g (g.id)}
			<li
				class="panel flex flex-col overflow-hidden border-line-strong shadow-[0_6px_0_var(--line-strong)] transition duration-200 ease-out hover:-translate-y-1"
			>
				<GameCover game={g.id} class="aspect-[16/8] {g.soon ? 'saturate-50' : ''}" />
				<div class="flex flex-1 flex-col p-4">
					<div class="flex items-center justify-between gap-2">
						<h3 class="text-lg font-semibold">{g.name}</h3>
						{#if g.soon}
							<span class="tag">Soon</span>
						{:else}
							<span class="flex items-center gap-1 text-sm text-ink-soft">
								<Icon name="users" size={15} />{players(g.seats)}
								<Icon name="clock" size={15} class="ml-2" />{g.time}
							</span>
						{/if}
					</div>
					<p class="mt-1.5 flex-1 text-sm leading-relaxed text-ink-soft">{g.blurb}</p>
					{#if g.expansions?.length}
						<p class="mt-2.5 flex flex-wrap items-center gap-1.5 text-sm text-ink-soft">
							Also with
							{#each g.expansions as x (x.id)}
								<a
									href="/rules?game={g.id}&expansion={x.id}"
									class="rounded-full"
									aria-label="How to play the {x.name} expansion"
								>
									<ModeTag name={x.name} />
								</a>
							{/each}
						</p>
					{/if}
					{#if !g.soon}
						<div class="mt-4 grid grid-cols-[1fr_1fr_auto] gap-2">
							<button class="btn-primary" onclick={() => onHost(g.id)}>Play</button>
							<button class="btn-secondary" onclick={() => onPractice(g.id)}>Practice</button>
							<a
								class="btn-secondary w-11 px-0"
								href="/rules?game={g.id}"
								aria-label="How to play {g.name}"
								title="How to play"
							>
								<Icon name="book" size={19} />
							</a>
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>
