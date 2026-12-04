<!--
	An on/off setting as one tappable row: the label (and an optional hint) with a switch at the
	end. The whole row is the target, so it's easy to hit on a phone.
-->
<script lang="ts">
	interface Props {
		checked: boolean;
		label: string;
		hint?: string;
		disabled?: boolean;
		onchange?: (on: boolean) => void;
		class?: string;
	}
	let {
		checked = $bindable(),
		label,
		hint,
		disabled = false,
		onchange,
		class: cls = ''
	}: Props = $props();
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	{disabled}
	class="flex min-h-11 w-full items-start gap-3 rounded-xl py-1.5 text-left disabled:cursor-not-allowed {cls}"
	onclick={() => {
		checked = !checked;
		onchange?.(checked);
	}}
>
	<span class="min-w-0 flex-1">
		<span class="block font-medium">{label}</span>
		{#if hint}<span class="mt-0.5 block text-sm leading-relaxed text-ink-soft">{hint}</span>{/if}
	</span>
	<span
		class="relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors motion-reduce:transition-none {checked
			? 'bg-accent'
			: 'bg-line-strong'} {disabled ? 'opacity-50' : ''}"
		aria-hidden="true"
	>
		<span
			class="absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow transition-transform motion-reduce:transition-none {checked
				? 'translate-x-4'
				: ''}"
		></span>
	</span>
</button>
