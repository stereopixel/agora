<!-- The tile drawn this turn, beside the prompt for everyone to see. Yours turns when tapped. -->
<script lang="ts">
	import TileArt from './TileArt.svelte';

	interface Props {
		layout: number | null;
		rot: number;
		/** Turns it; null when it isn't yours to turn. */
		onturn: (() => void) | null;
	}
	let { layout, rot, onturn }: Props = $props();
</script>

<button
	class="drawn"
	class:yours={onturn}
	disabled={!onturn}
	onclick={() => onturn?.()}
	aria-label={onturn ? 'Turn your tile' : layout === null ? 'No tile drawn' : 'The tile drawn'}
>
	{#if layout !== null}
		<svg viewBox="0 -22 100 122" aria-hidden="true"><TileArt {layout} {rot} /></svg>
		{#if onturn}
			<span class="turn" aria-hidden="true">⟳</span>
		{/if}
	{/if}
</button>

<style>
	.drawn {
		position: relative;
		flex: none;
		width: 5rem;
		height: 5rem;
		align-self: center;
		padding: 0.25rem;
		border-radius: 0.9rem;
		background: var(--surface);
		box-shadow: var(--shadow-float);
	}
	.drawn.yours {
		outline: 3px solid var(--mw-legal);
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.6rem;
	}
	.turn {
		position: absolute;
		right: -0.35rem;
		top: -0.35rem;
		display: grid;
		width: 1.6rem;
		height: 1.6rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-weight: 700;
	}
</style>
