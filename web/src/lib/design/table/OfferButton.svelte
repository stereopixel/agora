<!-- "Offer" on a rival's card (`SeatTile`'s `actions`). `edge`: a compact card's right end, full height. -->
<script lang="ts">
	import Icon from '../Icon.svelte';

	interface Props {
		name: string;
		seat: number;
		edge?: boolean;
		onclick: () => void;
	}
	let { name, seat, edge = false, onclick }: Props = $props();
</script>

<button
	class="offer-btn"
	class:edge
	data-tut="offer-to:{seat}"
	aria-label="Offer {name} a trade"
	{onclick}
>
	<Icon name="swap" size={edge ? 16 : 14} />{#if !edge}Offer{/if}
</button>

<style>
	.offer-btn {
		display: inline-flex;
		min-height: 2rem;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.5rem;
		border: 1px solid var(--line-strong);
		background: var(--surface-2);
		padding: 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 650;
		color: var(--ink);
	}
	/* a compact card's: the card's right end, its full height */
	.offer-btn.edge {
		width: 2.75rem;
		min-height: 2.75rem;
		justify-content: center;
		border-width: 0 0 0 1px;
		border-radius: 0 0.75rem 0.75rem 0;
		padding: 0;
	}
	.offer-btn:hover {
		border-color: var(--accent);
	}
</style>
