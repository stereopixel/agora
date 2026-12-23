<!--
	The header on every page outside a game: the logo tile home, a stamp saying what Agora is, the
	site's sections, and on the right the shop with your coins and your account (only where the
	store is open: accounts exist for buying), your profile and settings. Sticky paper bar ruled in
	ink, as on the landing.
-->
<script lang="ts">
	import { runtimeConfig } from '#lib/config.js';
	import { readyGames } from '#lib/engine/index.js';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import { profile } from '#lib/profile/profile.svelte.js';
	import Logo from './Logo.svelte';
	import Settings from './Settings.svelte';
	import Price from './shop/Price.svelte';
	import { account } from '#lib/account/account.svelte.js';

	interface Props {
		home?: string;
		/** Links in the nav, after the site's own. */
		links?: { href: string; label: string }[];
	}
	let { home = '/', links = [] }: Props = $props();
	let settings = $state(false);
	const store = runtimeConfig().store;
	const count = readyGames().length;
	const nav = $derived([
		{ href: `${home}#games`, label: 'The shelf' },
		{ href: '/rules', label: 'Rules' },
		...links
	]);
</script>

<header class="sticky top-0 z-30 border-b-2 border-rule bg-bg/95 backdrop-blur">
	<div class="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 md:px-6">
		<a
			href={home}
			class="group flex h-11 min-w-11 items-center gap-2.5 rounded-lg"
			aria-label="Agora home"
		>
			<span
				class="grid size-9 place-items-center rounded-md border-2 border-rule bg-accent text-accent-ink shadow-hard-sm transition-transform group-hover:-rotate-6 motion-reduce:transition-none"
			>
				<span class="contents" style="--accent: var(--rule)">
					<Logo markOnly class="text-[1.15rem]" />
				</span>
			</span>
			<!-- With coins to show, a phone has no room for the word beside the mark. -->
			<span
				class="font-brand text-2xl font-extrabold tracking-tight text-ink {store && account.me
					? 'max-sm:hidden'
					: ''}"
				aria-hidden="true"
			>
				agora
			</span>
		</a>
		<span class="stamp hidden rounded border border-rule bg-kraft px-2.5 py-0.5 lg:inline-block">
			{count} games · in your browser
		</span>

		<nav class="ml-auto hidden items-center gap-1 text-sm font-bold md:flex" aria-label="Sections">
			{#each nav as l (l.href)}
				<a
					href={l.href}
					class="inline-flex h-11 items-center px-2.5 text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline hover:decoration-accent hover:decoration-2"
				>
					{l.label}
				</a>
			{/each}
		</nav>

		<div class="flex items-center gap-1 max-md:ml-auto">
			{#if store}
				<a href="/store" class="btn-ghost btn-sm h-11 gap-2 px-3">
					Shop
					{#if account.me}<Price coins={account.me.coins} class="text-sm" />{/if}
				</a>
				{#if account.me}
					<a href="/account" class="btn-icon" aria-label="Account" title="Account">
						<Icon name="users" size={20} />
					</a>
				{:else}
					<a href="/account" class="btn-secondary btn-sm h-11">Sign in</a>
				{/if}
			{/if}
			<a
				href="/profile"
				class="grid size-11 place-items-center rounded-lg transition hover:bg-surface-2"
				aria-label="Your profile"
				title="Your profile"
			>
				<Avatar code={profile.avatar} name={profile.name} size={30} />
			</a>
			<button
				class="btn-icon"
				onclick={() => (settings = true)}
				aria-label="Settings"
				title="Settings"
			>
				<Icon name="settings" size={20} />
			</button>
		</div>
	</div>
</header>

<Settings bind:open={settings} />
