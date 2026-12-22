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
				? 'No. Pick a name and play. An account only keeps the coins and looks you buy across devices.'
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
						a: 'Looks only: painted board and table styles. They never change how a game plays.'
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

<section class="mx-auto w-full max-w-7xl px-4 py-12 md:px-6" aria-labelledby="faq-title">
	<h2 id="faq-title" class="font-brand text-3xl font-extrabold tracking-tight">Questions</h2>
	<div class="mt-5 grid max-w-3xl gap-3">
		{#each faq as f (f.q)}
			<details class="group rounded-lg border-2 border-rule bg-surface px-4">
				<summary
					class="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 font-bold"
				>
					{f.q}
					<span
						class="font-mono text-lg text-accent transition group-open:rotate-45 motion-reduce:transition-none"
						aria-hidden="true"
					>
						+
					</span>
				</summary>
				<p class="border-t border-dashed border-line-strong py-3 leading-relaxed text-ink-soft">
					{f.a}
				</p>
			</details>
		{/each}
	</div>
</section>
