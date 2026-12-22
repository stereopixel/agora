<!--
	The links every page outside a game ends with: the connection test and the legal pages.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let { children, class: cls = '' }: { children?: Snippet; class?: string } = $props();
	const links = [
		{ href: '/rules', label: 'Rules' },
		{ href: '/privacy', label: 'Privacy' },
		{ href: '/terms', label: 'Terms' },
		{ href: '/imprint', label: 'Imprint' }
	];
</script>

<div
	class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-ink-soft {cls}"
>
	{#if children}{@render children()}{/if}
	<nav class="flex flex-wrap items-center gap-x-4" aria-label="About this site">
		<a href="/network" class="inline-flex min-h-11 items-center gap-1.5 hover:text-ink">
			<Icon name="wifi" size={16} /> Test my connection
		</a>
		{#each links as l (l.href)}
			<a
				href={l.href}
				class="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-ink"
			>
				{l.label}
			</a>
		{/each}
	</nav>
</div>
