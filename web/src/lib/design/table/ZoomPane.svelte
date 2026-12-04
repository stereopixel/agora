<!--
	A closer look at a board too wide for a phone: one button draws it larger inside the same box,
	and a finger pans it. Taps on the board work as before; the box itself never changes size.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '../Icon.svelte';
	import type { StageRoom } from './Stage.svelte';

	interface Props {
		/** The stage's room. */
		room: StageRoom;
		/** The board, drawn into the room it is given: the stage's, or a larger one while zoomed. */
		children: Snippet<[StageRoom]>;
		/** What it zooms into, for the button's name ("the woods"). */
		of?: string;
		/** How much larger. */
		by?: number;
	}
	let { room, children, of = 'the board', by = 1.9 }: Props = $props();
	let zoomed = $state(false);
	const large = $derived<StageRoom>({
		w: Math.round(room.w * by),
		h: Math.round(room.h * by),
		keep: [],
		top: 0,
		bottom: 0
	});
	/** Opens on the middle of the board. */
	function centre(node: HTMLElement) {
		node.scrollLeft = (node.scrollWidth - node.clientWidth) / 2;
		node.scrollTop = (node.scrollHeight - node.clientHeight) / 2;
	}
</script>

{#if zoomed}
	<div class="pane" {@attach centre}>
		<div style:width="{large.w}px" style:height="{large.h}px">{@render children(large)}</div>
	</div>
{:else}
	{@render children(room)}
{/if}
<button
	class="zoom"
	style:bottom="{room.bottom + 8}px"
	aria-pressed={zoomed}
	aria-label={zoomed ? `Show all of ${of}` : `Zoom in on ${of}`}
	onclick={() => (zoomed = !zoomed)}
>
	<Icon name={zoomed ? 'minus' : 'plus'} size={22} />
</button>

<style>
	.pane {
		position: absolute;
		inset: 0;
		overflow: auto;
		overscroll-behavior: contain;
		touch-action: pan-x pan-y;
	}
	.zoom {
		position: absolute;
		right: 8px;
		z-index: 10;
		display: grid;
		width: 44px;
		height: 44px;
		place-items: center;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	.zoom[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
</style>
