<!-- Questions people ask before a first game; how fairness works is told here, not up top. -->
<script lang="ts">
	interface Props {
		/** The store is open (coins and looks exist). */
		store?: boolean;
	}
	let { store = false }: Props = $props();

	const faq = $derived([
		{
			q: 'Do I need an account?',
			a: store
				? 'No. Pick a name and play. An account only keeps your coins and looks across devices.'
				: 'No. Pick a name and play.'
		},
		{
			q: 'Is it fair?',
			a: 'Yes. Cards are shuffled by every player together, hidden hands are encrypted with a key split between all players, and every move is checked by every browser at the table. Nobody can peek or cheat, not even the host.'
		},
		...(store
			? [
					{
						q: 'What do coins buy?',
						a: 'Looks only: board styles, card backs, avatar frames and banners. They never change how a game plays.'
					}
				]
			: []),
		{
			q: 'Does it work on my phone?',
			a: 'Yes. Every game is made for phones as well as big screens, and players on both can share a table.'
		},
		{
			q: 'Does the game run on a server?',
			a: 'No. It runs in the players’ browsers. Our servers only help them find each other, and pass messages along when a direct connection isn’t possible.'
		}
	]);
</script>

<section class="border-t border-line py-12" aria-labelledby="faq-title">
	<h2 id="faq-title" class="font-brand text-[1.75rem] font-bold">Questions</h2>
	<div class="mt-5 grid max-w-3xl gap-2">
		{#each faq as f (f.q)}
			<details class="group rounded-xl border border-line bg-surface px-4">
				<summary
					class="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 font-semibold"
				>
					{f.q}
					<span class="text-ink-soft transition group-open:rotate-45" aria-hidden="true">+</span>
				</summary>
				<p class="pb-4 leading-relaxed text-ink-soft">{f.a}</p>
			</details>
		{/each}
	</div>
</section>
