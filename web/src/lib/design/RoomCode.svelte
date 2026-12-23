<!--
	The table code, big enough to read across a room, with the ways to pass it on: tap it to copy
	it, copy the invite link, show a QR code for a phone, or the system share sheet where there is one.
-->
<script lang="ts">
	import Sheet from './Sheet.svelte';
	import Icon from './Icon.svelte';
	import QrCode from './QrCode.svelte';
	import { copyText } from './copy.js';
	import { toast } from './toast.svelte.js';

	interface Props {
		code: string;
		/** The link that opens the join screen with the code filled in. */
		invite: string;
		/** What the table is, for the share sheet ("Hearts"). */
		game?: string;
		size?: 'lg' | 'sm';
	}
	let { code, invite, game = 'a game', size = 'lg' }: Props = $props();

	let qrOpen = $state(false);
	const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	async function copy() {
		if (await copyText(invite)) toast('Invite link copied', 'good');
		else qrOpen = true;
	}
	/** The code was just copied: its button says so for a moment. */
	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	async function copyCode() {
		if (!(await copyText(code))) {
			qrOpen = true;
			return;
		}
		toast(`Code ${code} copied`, 'good');
		copied = true;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 2000);
	}
	async function share() {
		try {
			await navigator.share({ title: `Join my ${game} table`, text: `Table ${code}`, url: invite });
		} catch {
			// Dismissed.
		}
	}
</script>

<div class="flex flex-col {size === 'lg' ? 'items-stretch' : 'items-start'}">
	<button
		class="code group"
		class:lg={size === 'lg'}
		onclick={copyCode}
		aria-label="Copy the table code {code.split('').join(' ')}"
		title="Copy the code"
	>
		{#each code.split('') as ch, i (i)}
			<span class="letter" aria-hidden="true">{ch}</span>
		{/each}
		<span class="copy" class:copied aria-hidden="true">
			<Icon name={copied ? 'check' : 'copy'} size={18} />
			{copied ? 'Copied' : 'Copy'}
		</span>
	</button>
	<div class="mt-4 flex gap-2">
		<button class="btn-primary flex-1" onclick={copy}>
			<Icon name="copy" size={18} /> Copy invite link
		</button>
		<button
			class="btn-secondary w-11 px-0"
			onclick={() => (qrOpen = true)}
			aria-label="QR code"
			title="QR code"
		>
			<Icon name="qr" size={18} />
		</button>
		{#if canShare}
			<button class="btn-secondary w-11 px-0" onclick={share} aria-label="Share" title="Share">
				<Icon name="share" size={18} />
			</button>
		{/if}
	</div>
</div>

<Sheet bind:open={qrOpen} title="Scan to join" lead="Point a phone camera at the code.">
	<QrCode text={invite} label="QR code for {invite}" class="mx-auto w-full max-w-64" />
	<p class="mt-4 text-center font-mono text-3xl font-semibold tracking-[0.25em]">{code}</p>
	<p class="mt-1 text-center text-xs break-all text-ink-soft select-all">{invite}</p>
</Sheet>

<style>
	/* One strip: the letters, then the word that says tapping it copies them. */
	.code {
		display: flex;
		overflow: hidden;
		border: 2px solid var(--rule);
		border-radius: 0.5rem;
		background: var(--surface);
		cursor: pointer;
	}
	.code:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.letter {
		display: grid;
		width: 2rem;
		height: 2.75rem;
		flex: 1;
		place-items: center;
		border-right: 1px solid var(--line-strong);
		font-family: var(--font-mono);
		font-size: 1.25rem;
		font-weight: 700;
	}
	.lg .letter {
		height: 3.5rem;
		font-size: 1.75rem;
	}
	.copy {
		display: grid;
		width: 4rem;
		flex: none;
		align-content: center;
		justify-items: center;
		gap: 0.15rem;
		border-left: 1px solid var(--rule);
		background: var(--ochre-soft);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.code:hover .copy,
	.copy.copied {
		background: var(--ink);
		color: var(--bg);
	}
</style>
