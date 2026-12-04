<!-- How a game night goes: three squares along a track. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';

	const points = [
		{
			icon: 'users',
			title: 'No account needed',
			body: 'Share a five-letter code. Everyone plays in the browser, connected straight to each other.'
		},
		{
			icon: 'lock',
			title: 'Nobody peeks',
			body: 'Hidden hands are encrypted with a key split between all players. Not even the host sees yours.'
		},
		{
			icon: 'shield',
			title: 'Fair by design',
			body: 'Every shuffle and roll mixes in randomness from every player and is checked by every browser.'
		}
	] as const;
</script>

<section class="border-t border-line py-12" aria-label="How it works">
	<ol class="relative grid gap-8 sm:grid-cols-3">
		<li
			class="absolute inset-x-6 top-6 hidden border-t-2 border-dashed border-line-strong sm:block"
			aria-hidden="true"
		></li>
		{#each points as p (p.title)}
			<li class="relative flex gap-4 sm:block">
				<span
					class="grid size-12 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface text-accent shadow-[0_4px_0_var(--line-strong)]"
				>
					<Icon name={p.icon} size={22} />
				</span>
				<div>
					<h3 class="font-semibold sm:mt-4">{p.title}</h3>
					<p class="mt-1 text-sm leading-relaxed text-ink-soft">{p.body}</p>
				</div>
			</li>
		{/each}
	</ol>
</section>
