<!--
	A player's colour this game, named on your card and on any player's sheet: a swatch in your seat colour and its name
	(`seats.ts`). Seats change every game, so this is where you check which pieces are yours.
-->
<script lang="ts">
	import { seatColour, seatVar } from './seats.js';

	let { seat }: { seat: number } = $props();
</script>

<span class="your-colour">
	<i style:background={seatVar(seat)} aria-hidden="true"></i>{seatColour(seat)}
</span>

<style>
	.your-colour {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.3rem;
		color: var(--ink-soft);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		font-weight: 600;
		line-height: 1;
	}
	i {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 3px;
		box-shadow: 0 0 0 1.5px var(--ink);
	}
</style>
