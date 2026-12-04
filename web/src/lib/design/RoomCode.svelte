<!--
	The table code, big enough to read across a room, with the ways to pass it on: copy the
	invite link, show a QR code for a phone, or the system share sheet where there is one.
-->
<script lang="ts">
	import Sheet from './Sheet.svelte';
	import Icon from './Icon.svelte';
	import QrCode from './QrCode.svelte';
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
		try {
			await navigator.clipboard.writeText(invite);
			toast('Invite link copied', 'good');
		} catch {
			qrOpen = true;
		}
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
	<p class="flex gap-1.5" aria-label="Table code {code.split('').join(' ')}">
		{#each code.split('') as ch, i (i)}
			<span
				class="grid place-items-center rounded-xl border border-line bg-surface-2 font-mono font-semibold {size ===
				'lg'
					? 'h-16 w-13 text-4xl'
					: 'h-10 w-8 text-xl'}"
				aria-hidden="true"
			>
				{ch}
			</span>
		{/each}
	</p>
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
