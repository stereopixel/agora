<!--
	The header outside a game: logo home, your profile (avatar), the shop with your coins and
	your account (only where the store is open: accounts exist for buying) and settings.
-->
<script lang="ts">
	import { runtimeConfig } from '#lib/config.js';
	import Avatar from './Avatar.svelte';
	import Icon from './Icon.svelte';
	import { profile } from '#lib/profile/profile.svelte.js';
	import Logo from './Logo.svelte';
	import Settings from './Settings.svelte';
	import Price from './shop/Price.svelte';
	import { account } from '#lib/account/account.svelte.js';

	interface Props {
		home?: string;
		/** Links on the right, before settings. */
		links?: { href: string; label: string }[];
	}
	let { home = '/', links = [] }: Props = $props();
	let settings = $state(false);
	const store = runtimeConfig().store;
</script>

<header class="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-8">
	<a
		href={home}
		class="-ml-1 flex h-11 items-center rounded-lg px-1 text-[1.35rem] text-ink"
		aria-label="Agora home"
	>
		<Logo />
	</a>
	<nav class="ml-auto flex items-center gap-1" aria-label="Site">
		{#each links as l (l.href)}
			<a href={l.href} class="btn-ghost btn-sm h-11 px-3">{l.label}</a>
		{/each}
		{#if store}
			<a href="/store" class="btn-ghost btn-sm h-11 gap-2 px-3">
				Shop
				{#if account.me}<Price coins={account.me.coins} class="text-sm" />{/if}
			</a>
			<a href="/account" class="btn-icon" aria-label="Account" title="Account">
				<Icon name="users" size={20} />
			</a>
		{/if}
		<a
			href="/profile"
			class="grid size-11 place-items-center rounded-xl transition hover:bg-surface-2"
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
	</nav>
</header>

<Settings bind:open={settings} />
