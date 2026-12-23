<!--
	Why you're not at the table: a bad code, a connection that failed, a table that closed, or a
	host that turned you away. A private table asks for its password right here.
-->
<script lang="ts">
	import { MAX_PASSWORD } from '#lib/protocol/messages.js';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import Icon from '#lib/design/Icon.svelte';

	interface Props {
		title: string;
		body: string;
		/** Ask for a private table's password; `retry` joins again with it. */
		password?: { value: string; retry: (password: string) => void } | null;
		/** The way on, before going home. */
		action?: { label: string; onclick: () => void } | null;
		/** Offer the connection test (a network problem). */
		network?: boolean;
		trace?: string[];
		home?: string;
	}
	let {
		title,
		body,
		password = null,
		action = null,
		network = false,
		trace = [],
		home = '/'
	}: Props = $props();
	let typed = $state('');
	$effect.pre(() => {
		typed = password?.value ?? '';
	});
</script>

<div class="paper-grain flex min-h-dvh flex-col">
	<AppHeader {home} />
	<main class="mx-auto grid w-full max-w-md flex-1 place-items-center px-4 pb-24">
		<div class="w-full">
			<span
				class="grid size-12 place-items-center rounded-lg border-2 border-rule {password
					? 'bg-surface-2 text-ink'
					: 'bg-danger-soft text-danger'}"
			>
				<Icon name={password ? 'key' : 'alert'} size={24} />
			</span>
			<h1 class="mt-5 font-brand text-4xl font-extrabold">{title}</h1>
			<p class="mt-2 leading-relaxed text-ink-soft">{body}</p>
			{#if password}
				<form
					class="mt-5 flex gap-2"
					onsubmit={(e) => {
						e.preventDefault();
						if (typed.trim()) password.retry(typed.trim());
					}}
				>
					<label class="sr-only" for="table-password">Password</label>
					<input
						id="table-password"
						class="field min-w-0 flex-1 font-mono"
						placeholder="Password"
						maxlength={MAX_PASSWORD}
						autocomplete="off"
						spellcheck="false"
						bind:value={typed}
					/>
					<button class="btn-primary" type="submit" disabled={!typed.trim()}>Join</button>
				</form>
			{/if}
			<div class="mt-6 flex flex-col gap-2 sm:flex-row">
				{#if action}<button class="btn-accent" onclick={action.onclick}>{action.label}</button>{/if}
				<a href={home} class={password || action ? 'btn-secondary' : 'btn-primary'}>
					Back to the start
				</a>
				{#if network}
					<a href="/network" class="btn-secondary">Test my connection</a>
				{/if}
			</div>
			{#if trace.length}
				<details class="mt-6 text-sm text-ink-soft">
					<summary class="flex min-h-11 cursor-pointer items-center gap-1.5">
						Connection details <Icon name="chevron" size={16} />
					</summary>
					<pre
						class="mt-2 overflow-x-auto rounded-xl bg-surface-2 p-3 text-xs whitespace-pre-wrap">{trace.join(
							'\n'
						)}</pre>
				</details>
			{/if}
		</div>
	</main>
</div>
