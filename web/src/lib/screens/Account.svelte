<!--
	Your account: sign in with an emailed code or a passkey, see what you own and your receipts,
	add a passkey, sign out or delete it all. Only needed for buying; playing never asks.
-->
<script lang="ts" module>
	import type { Me } from '#lib/account/api.js';
	import type { AccountStatus } from '#lib/account/account.svelte.js';

	export interface AccountActions {
		sendCode: (email: string) => Promise<void>;
		verifyCode: (email: string, code: string) => Promise<void>;
		passkey: () => Promise<void>;
		addPasskey: () => Promise<void>;
		signOut: () => Promise<void>;
		deleteAccount: () => Promise<void>;
		receipts: () => Promise<void>;
	}
	export type { Me, AccountStatus };
</script>

<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import { itemName, price } from '#lib/skins/catalog.js';

	interface Props {
		status: AccountStatus;
		me: Me | null;
		actions: AccountActions;
		/** Back from checkout: what to say while the purchase arrives (null: nothing pending). */
		checkout?: 'waiting' | 'arrived' | 'slow' | null;
		/** The store is open (links to it). */
		store?: boolean;
		/** Prototype: start on the code step for this address. */
		codeFor?: string;
	}
	let { status, me, actions, checkout = null, store = false, codeFor }: Props = $props();

	let email = $state('');
	let code = $state('');
	let step = $state<'email' | 'code'>('email');
	let busy = $state<string | null>(null);
	let error = $state<string | null>(null);
	let confirmDelete = $state(false);
	let passkeyAdded = $state(false);
	$effect(() => {
		if (codeFor) {
			email = codeFor;
			step = 'code';
		}
	});

	async function run(what: string, fn: () => Promise<void>) {
		busy = what;
		error = null;
		try {
			await fn();
			return true;
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
			return false;
		} finally {
			busy = null;
		}
	}

	const date = (iso: string) =>
		new Date(iso).toLocaleDateString(undefined, {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
</script>

<main class="mx-auto w-full max-w-xl px-4 pt-4 pb-16 sm:px-8">
	<p class="label">Account</p>

	{#if status === 'unknown'}
		<h1 class="mt-2 text-3xl font-semibold">Your account</h1>
		<p class="mt-6 text-ink-soft" role="status">Checking…</p>
	{:else if status === 'unavailable'}
		<h1 class="mt-2 text-3xl font-semibold">Accounts aren’t available</h1>
		<p class="mt-2 leading-relaxed text-ink-soft">
			This site can’t reach its account service right now. Playing works without one, so your tables
			aren’t affected.
		</p>
	{:else if status === 'guest' || !me}
		<h1 class="mt-2 text-3xl font-semibold">Sign in</h1>
		<p class="mt-2 leading-relaxed text-ink-soft">
			You only need an account to buy looks for your tables. Playing never needs one.
		</p>

		{#if step === 'email'}
			<form
				class="mt-8 space-y-4"
				onsubmit={async (e) => {
					e.preventDefault();
					if (await run('send', () => actions.sendCode(email.trim()))) step = 'code';
				}}
			>
				<label class="block">
					<span class="label mb-2 block">Email</span>
					<input
						class="field"
						type="email"
						required
						autocomplete="email webauthn"
						placeholder="you@example.com"
						bind:value={email}
					/>
				</label>
				<button class="btn-primary btn-lg w-full" type="submit" disabled={busy !== null}>
					<Icon name="mail" size={18} />
					{busy === 'send' ? 'Sending…' : 'Email me a code'}
				</button>
			</form>
			<div class="my-5 flex items-center gap-3 text-sm text-ink-soft" aria-hidden="true">
				<span class="h-px flex-1 bg-line"></span> or <span class="h-px flex-1 bg-line"></span>
			</div>
			<button
				class="btn-secondary btn-lg w-full"
				disabled={busy !== null}
				onclick={() => run('passkey', actions.passkey)}
			>
				<Icon name="key" size={18} />
				{busy === 'passkey' ? 'Waiting for your device…' : 'Sign in with a passkey'}
			</button>
			<p class="mt-4 text-sm leading-relaxed text-ink-soft">
				New here? The code creates your account. No password to remember.
			</p>
		{:else}
			<form
				class="mt-8 space-y-4"
				onsubmit={async (e) => {
					e.preventDefault();
					await run('verify', () => actions.verifyCode(email.trim(), code.trim()));
				}}
			>
				<p class="leading-relaxed">
					We sent a six-digit code to <strong class="font-semibold break-all">{email}</strong>. It
					works for ten minutes.
				</p>
				<label class="block">
					<span class="label mb-2 block">Code</span>
					<input
						class="field code-text text-lg"
						inputmode="numeric"
						autocomplete="one-time-code"
						pattern={'[0-9]{6}'}
						maxlength="6"
						required
						placeholder="000000"
						bind:value={code}
					/>
				</label>
				<button class="btn-primary btn-lg w-full" type="submit" disabled={busy !== null}>
					{busy === 'verify' ? 'Checking…' : 'Sign in'}
				</button>
				<button
					class="btn-ghost w-full"
					type="button"
					onclick={() => {
						step = 'email';
						code = '';
						error = null;
					}}
				>
					Use another email
				</button>
			</form>
		{/if}
	{:else}
		<h1 class="mt-2 text-3xl font-semibold">Your account</h1>
		<p class="mt-2 break-all text-ink-soft">{me.user.email}</p>

		{#if checkout}
			<div
				class="mt-6 flex items-start gap-3 rounded-2xl p-4 {checkout === 'arrived'
					? 'bg-accent-soft'
					: 'bg-surface-2'}"
				role="status"
			>
				<Icon name={checkout === 'arrived' ? 'check' : 'clock'} size={20} class="mt-0.5 shrink-0" />
				<p class="leading-relaxed">
					{#if checkout === 'waiting'}
						Thanks! Your payment went through; adding it to your account…
					{:else if checkout === 'arrived'}
						It’s yours. Everyone at your next table will see it.
					{:else}
						Your payment went through but hasn’t reached us yet. It will show here within a few
						minutes; you don’t need to pay again.
					{/if}
				</p>
			</div>
		{/if}

		<section class="mt-8">
			<h2 class="label mb-3">What you own</h2>
			{#if me.items.length}
				<ul class="flex flex-wrap gap-2">
					{#each me.items as item (item)}
						<li class="rounded-full bg-surface-2 px-3 py-1.5 text-sm font-medium">
							{itemName(item)}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-ink-soft">
					Nothing yet.{#if store}
						<a class="font-medium text-accent underline-offset-2 hover:underline" href="/store">
							Browse the store
						</a>{/if}
				</p>
			{/if}
		</section>

		{#if me.orders.length}
			<section class="mt-8">
				<h2 class="label mb-3">Purchases</h2>
				<ul class="panel divide-y divide-line">
					{#each me.orders as o (o.id)}
						<li class="flex items-center gap-3 px-4 py-3">
							<div class="min-w-0 flex-1">
								<p class="font-medium">{itemName(o.item)}</p>
								<p class="text-sm text-ink-soft">{date(o.paidAt)}</p>
							</div>
							<p class="text-right text-sm tabular-nums">
								{#if o.status === 'refunded'}
									<span class="text-ink-soft line-through">{price(o.amount, o.currency)}</span>
									<span class="block text-xs text-ink-soft">Refunded</span>
								{:else}
									{price(o.amount, o.currency)}
								{/if}
							</p>
						</li>
					{/each}
				</ul>
				<button
					class="btn-ghost mt-2"
					disabled={busy !== null}
					onclick={() => run('receipts', actions.receipts)}
				>
					Receipts and invoices <Icon name="arrow-right" size={16} />
				</button>
			</section>
		{/if}

		<section class="mt-8">
			<h2 class="label mb-3">Signing in</h2>
			<div class="panel p-4">
				<p class="flex items-center gap-2 font-medium"><Icon name="key" size={18} /> Passkey</p>
				<p class="mt-1 text-sm leading-relaxed text-ink-soft">
					{passkeyAdded
						? 'Added. Next time, sign in with your fingerprint, face or device PIN.'
						: 'Sign in with your fingerprint, face or device PIN instead of waiting for a code.'}
				</p>
				{#if !passkeyAdded}
					<button
						class="btn-secondary mt-3"
						disabled={busy !== null}
						onclick={async () => {
							if (await run('add', actions.addPasskey)) passkeyAdded = true;
						}}
					>
						{busy === 'add' ? 'Waiting for your device…' : 'Add a passkey'}
					</button>
				{/if}
			</div>
		</section>

		<section class="mt-8 flex flex-col gap-2">
			<button
				class="btn-secondary"
				disabled={busy !== null}
				onclick={() => run('out', actions.signOut)}
			>
				<Icon name="leave" size={18} /> Sign out
			</button>
			{#if !confirmDelete}
				<button class="btn-ghost text-danger" onclick={() => (confirmDelete = true)}>
					Delete account
				</button>
			{:else}
				<div class="mt-2 rounded-2xl border border-danger/40 p-4">
					<p class="font-medium">Delete your account?</p>
					<p class="mt-1 text-sm leading-relaxed text-ink-soft">
						Your sign-in and everything you own go for good, and can’t be restored. Receipts stay
						with our merchant of record.
					</p>
					<div class="mt-3 flex gap-2">
						<button
							class="btn-danger"
							disabled={busy !== null}
							onclick={() => run('delete', actions.deleteAccount)}
						>
							{busy === 'delete' ? 'Deleting…' : 'Delete everything'}
						</button>
						<button class="btn-ghost" onclick={() => (confirmDelete = false)}> Keep it </button>
					</div>
				</div>
			{/if}
		</section>
	{/if}

	{#if error}
		<p class="mt-4 flex items-start gap-2 text-sm text-danger" role="alert">
			<Icon name="alert" size={16} class="mt-0.5 shrink-0" />
			{error}
		</p>
	{/if}
</main>
