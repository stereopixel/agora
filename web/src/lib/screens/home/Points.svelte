<!-- Why it's fun, in three cards; how it's fair lives in the FAQ below. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';

	const points = [
		{
			icon: 'users',
			title: 'Play with friends anywhere',
			body: 'Send a code. Phone, tablet or laptop, everyone sits at the same table.'
		},
		{
			icon: 'book',
			title: 'Learn as you play',
			body: 'The table shows what you can do next, so nobody needs to read the box first.'
		},
		{
			icon: 'bot',
			title: 'Start in seconds',
			body: 'Open the page, pick a game, deal. Bots fill any empty seat.'
		}
	] as const;
</script>

<section class="grid gap-4 pb-12 sm:grid-cols-3" aria-label="Why play here">
	{#each points as p (p.title)}
		<div class="flex gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
			<span class="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
				<Icon name={p.icon} size={22} />
			</span>
			<div>
				<h3 class="font-brand font-bold">{p.title}</h3>
				<p class="mt-1 text-[0.9375rem] leading-relaxed text-ink-soft">{p.body}</p>
			</div>
		</div>
	{/each}
</section>
