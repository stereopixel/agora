<!-- The trade panel folded away: a chip in its corner, edged when an offer waits on you. -->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';

	let { held, waiting, onclick }: { held: number; waiting: boolean; onclick: () => void } =
		$props();
</script>

<button class="chip btn-secondary" class:waiting {onclick}>
	<Icon name="swap" size={15} /> Offers{#if held}<span class="num">· {held}</span>{/if}
</button>

<style>
	.chip {
		pointer-events: auto;
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		height: 2.75rem;
		gap: 0.4rem;
	}
	.waiting {
		border-color: var(--accent);
		box-shadow: 3px 3px 0 var(--accent);
	}
</style>
