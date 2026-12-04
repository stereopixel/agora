<!-- One of a few ways to answer, as a button that stays marked while it is the one chosen. -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		onclick: () => void;
		/** Whether it is the chosen one; leave out for a plain button. */
		pressed?: boolean;
		disabled?: boolean;
		title?: string;
		label?: string;
		children: Snippet;
		class?: string;
	}
	let {
		onclick,
		pressed,
		disabled = false,
		title,
		label,
		children,
		class: klass = 'px-3'
	}: Props = $props();
</script>

<button
	class="btn-secondary h-11 aria-pressed:border-accent aria-pressed:bg-accent/15 {klass}"
	aria-pressed={pressed}
	aria-label={label}
	{title}
	{disabled}
	{onclick}
>
	{@render children()}
</button>
