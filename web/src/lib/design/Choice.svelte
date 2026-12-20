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
		tut?: string;
		children: Snippet;
		class?: string;
	}
	let {
		onclick,
		pressed,
		disabled = false,
		title,
		label,
		tut,
		children,
		class: klass = 'px-3'
	}: Props = $props();
</script>

<button
	class="btn-secondary min-h-11 justify-center text-center aria-pressed:border-accent aria-pressed:bg-accent/15 {klass}"
	aria-pressed={pressed}
	aria-label={label}
	data-tut={tut}
	{title}
	{disabled}
	{onclick}
>
	{@render children()}
</button>
