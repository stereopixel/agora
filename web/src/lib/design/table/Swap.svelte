<!--
	A number on a mat that changed: for a moment the change ("+2", "−1") takes its place, then the
	number is back. They share one grid cell, so nothing moves and nothing covers anything. Use it
	where a corner pip would sit on the number itself (a stat, a score).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChangePip, { type Change } from './ChangePip.svelte';

	interface Props {
		change?: Change | null;
		children: Snippet;
	}
	let { change = null, children }: Props = $props();
</script>

<span class="swap">
	{#key change?.key}
		<span
			class="was"
			class:hush={!!change?.n}
			style={change ? `--delay: ${change.delay}ms; --hold: ${change.hold}ms` : undefined}
		>
			{@render children()}
		</span>
	{/key}
	<ChangePip {change} inline />
</span>

<style>
	.swap {
		display: inline-grid;
		align-items: center;
	}
	.was {
		grid-area: 1 / 1;
	}
	.hush {
		animation: hush var(--hold) linear var(--delay) both;
	}
	@keyframes hush {
		0%,
		3% {
			opacity: 1;
		}
		6%,
		94% {
			opacity: 0;
		}
		100% {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.hush {
			animation: none;
			visibility: hidden;
		}
	}
</style>
