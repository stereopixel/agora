<!-- A setting with a few named values: what it is on the left, the values on the right. -->
<script lang="ts" generics="T extends string">
	import Segmented from '../Segmented.svelte';

	interface Props {
		label: string;
		hint?: string;
		options: { value: T; label: string }[];
		value: T;
		onchange: (v: T) => void;
	}
	let { label, hint, options, value, onchange }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2.5">
	<span class="min-w-28 flex-1">
		<span class="block font-medium">{label}</span>
		{#if hint}<span class="block text-sm text-ink-soft">{hint}</span>{/if}
	</span>
	<Segmented {options} {value} {label} {onchange} class="w-60 max-sm:w-full" />
</div>
