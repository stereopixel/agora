<!--
	A page of plain text about the site (privacy, terms, imprint): the header, a readable column
	and the site footer.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import SiteFooter from '#lib/design/SiteFooter.svelte';

	interface Props {
		title: string;
		/** "Last changed …". */
		updated?: string;
		home?: string;
		children: Snippet;
	}
	let { title, updated, home = '/', children }: Props = $props();
</script>

<svelte:head><title>{title} · Agora</title></svelte:head>

<div class="flex min-h-dvh flex-col">
	<AppHeader {home} />
	<main class="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
		<h1 class="text-3xl font-semibold sm:text-4xl">{title}</h1>
		{#if updated}<p class="mt-2 text-sm text-ink-soft">Last changed {updated}</p>{/if}
		<div class="legal mt-8">{@render children()}</div>
	</main>
	<footer class="mx-auto w-full max-w-2xl px-4 sm:px-8">
		<SiteFooter class="border-t border-line py-6" />
	</footer>
</div>

<style>
	.legal :global(h2) {
		margin-top: 2.25rem;
		font-size: 1.25rem;
		font-weight: 600;
	}
	.legal :global(h3) {
		margin-top: 1.5rem;
		font-weight: 600;
	}
	.legal :global(p),
	.legal :global(ul) {
		margin-top: 0.75rem;
		line-height: 1.65;
		color: var(--ink-soft);
	}
	.legal :global(ul) {
		list-style: disc;
		padding-left: 1.25rem;
	}
	.legal :global(li + li) {
		margin-top: 0.35rem;
	}
	.legal :global(strong) {
		color: var(--ink);
		font-weight: 600;
	}
	.legal :global(a) {
		color: var(--accent);
		font-weight: 500;
	}
	.legal :global(a:hover) {
		text-decoration: underline;
	}
</style>
