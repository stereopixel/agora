<!--
	One of your offers someone turned down, kept in your offers until you act on it: the offer
	(`children`, a settled `OfferFold`) stamped "Turned down" in the refuser's colour, with Try again
	(back into the offer form to change it) and Dismiss. A refusal is never only a toast
	(docs/ui-standard.md).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { seatVar } from './seats.js';

	interface Props {
		id: number;
		/** Who turned it down. */
		by: number | null;
		who: (seat: number) => string;
		busy?: boolean;
		onagain: () => void;
		ondismiss: () => void;
		children: Snippet;
	}
	let { id, by, who, busy = false, onagain, ondismiss, children }: Props = $props();
</script>

<div class="refused" data-refused={id}>
	<span
		class="stamp"
		style:--stamp={by !== null ? seatVar(by, 'tag') : 'var(--danger)'}
		role="status"
	>
		Turned down{by !== null ? ` by ${who(by)}` : ''}
	</span>
	{@render children()}
	<div class="acts">
		<button class="btn-secondary btn-sm h-11" disabled={busy} onclick={onagain}>Try again</button>
		<button class="btn-ghost btn-sm h-11" onclick={ondismiss}>Dismiss</button>
	</div>
</div>

<style>
	.refused {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	/* a sticker across the card's top edge: it covers nothing the offer says */
	.stamp {
		position: relative;
		z-index: 1;
		align-self: flex-end;
		max-width: calc(100% - 1rem);
		margin: 0 0.5rem -1.1rem 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 0.1rem 0.45rem;
		border: 2.5px solid var(--stamp);
		border-radius: 6px;
		background: color-mix(in srgb, var(--surface) 88%, transparent);
		color: var(--stamp);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		transform: rotate(-5deg);
		pointer-events: none;
		animation: stamp-in 0.35s var(--ease-out, ease-out) both;
	}
	@keyframes stamp-in {
		from {
			opacity: 0;
			transform: rotate(-5deg) scale(1.6);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stamp {
			animation: none;
		}
	}
	.acts {
		display: flex;
		gap: 0.5rem;
	}
</style>
