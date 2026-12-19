<!--
	The buttons for a staged move, inside the prompt bar: take the newest step back (or cancel a
	move waiting for its confirm) and the one button that sends it. Escape does the same as the
	take-back button, unless you're typing. See `games/staged.ts`.
-->
<script lang="ts">
	import Icon from './Icon.svelte';

	interface Props {
		/** The sending button's label ("Done", "Build settlement"). */
		label: string;
		onconfirm: () => void;
		disabled?: boolean;
		/** Take back the newest step; omitted or `null` hides the button. */
		onundo?: (() => void) | null;
		/** "Undo" (steps of a plan) or "Cancel" (a single move waiting to be confirmed). */
		undo?: 'undo' | 'cancel';
	}
	let { label, onconfirm, disabled = false, onundo = null, undo = 'undo' }: Props = $props();

	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !onundo || e.defaultPrevented) return;
		const t = e.target as HTMLElement | null;
		if (t?.closest('input, textarea, select, [contenteditable], dialog')) return;
		e.preventDefault();
		onundo();
	}
</script>

<svelte:window {onkeydown} />

<span class="-my-1.5 flex shrink-0 items-center">
	{#if onundo}
		<button
			class="grid size-11 place-items-center rounded-full"
			aria-label={undo === 'cancel' ? 'Cancel' : 'Undo'}
			title={undo === 'cancel' ? 'Cancel (Esc)' : 'Undo (Esc)'}
			onclick={onundo}
		>
			<span class="grid size-8 place-items-center rounded-full bg-accent-ink/15">
				<Icon name={undo === 'cancel' ? 'close' : 'undo'} size={17} />
			</span>
		</button>
	{/if}
	<button class="pill h-11 px-0.5" data-tut="prompt-confirm" {disabled} onclick={onconfirm}>
		<span
			class="flex h-8 items-center rounded-full bg-accent-ink px-3.5 text-sm font-semibold text-accent"
		>
			{label}
		</span>
	</button>
</span>

<style>
	.pill:disabled {
		cursor: not-allowed;
		opacity: 0.45;
	}
</style>
