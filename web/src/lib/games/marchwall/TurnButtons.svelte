<!--
	The two buttons of your turn in the prompt bar: a plain one that names the step it takes back
	("Cancel", "Move tile", "Pick another") and the solid one that takes the next step. Escape is
	the first, Enter the second, unless you're typing.
-->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';

	interface Props {
		back: string | null;
		confirm: string | null;
		disabled?: boolean;
		onback: () => void;
		onconfirm: () => void;
	}
	let { back, confirm, disabled = false, onback, onconfirm }: Props = $props();

	function onkeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || disabled) return;
		if (
			e.target instanceof HTMLElement &&
			e.target.closest('input, textarea, select, button, dialog')
		) {
			return;
		}
		if (e.key === 'Escape' && back) {
			e.preventDefault();
			onback();
		} else if (e.key === 'Enter' && confirm) {
			e.preventDefault();
			onconfirm();
		}
	}
</script>

<svelte:window {onkeydown} />

<div class="flex items-center justify-end gap-2 whitespace-nowrap">
	{#if back}
		<span data-tut="turn-back">
			<PromptAction label={back} quiet {disabled} onclick={onback} />
		</span>
	{/if}
	{#if confirm}
		<span data-tut="turn-confirm">
			<PromptAction label={confirm} {disabled} onclick={onconfirm} />
		</span>
	{/if}
</div>
