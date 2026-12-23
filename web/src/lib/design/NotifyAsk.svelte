<!--
	The one-time question at an online table: should this browser notify you when it's your move?
	It floats over the top of the board (no layout shift, never over your card or the bar) and never comes back once answered; the
	same choice lives in Settings → Play.
-->
<script lang="ts">
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from './Icon.svelte';
	import { prefs, setNotifyAsked, setNotifyTurns } from '#lib/prefs.svelte.js';
	import { notifyBlocker, notifyTable, permission } from '#lib/notify/turn.svelte.js';

	const shown = $derived(
		!!notifyTable.live &&
			!prefs.notifyAsked &&
			!prefs.notifyTurns &&
			permission() === 'default' &&
			!notifyBlocker()
	);
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);

	/** Sits at the top of the board (never over your card or the bar), centred on it. */
	let at = $state<{ top: number; left: number } | null>(null);
	$effect(() => {
		if (!shown) return;
		let raf = 0;
		const tick = () => {
			const r = document.querySelector('[data-region="board"]')?.getBoundingClientRect();
			const next = r
				? { top: Math.round(r.top + 8), left: Math.round(r.left + r.width / 2) }
				: null;
			if (next?.top !== at?.top || next?.left !== at?.left) at = next;
			raf = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(raf);
	});

	async function turnOn() {
		setNotifyAsked();
		await setNotifyTurns(true);
	}
</script>

{#if shown}
	<div
		class="ask"
		role="dialog"
		aria-label="Move notifications"
		data-notify-ask
		style={at ? `top:${at.top}px;left:${at.left}px` : undefined}
		in:fly={{ y: -10, duration: 200 * motion }}
		out:fly={{ y: -6, duration: 150 * motion }}
	>
		<Icon name="bell" size={18} />
		<span class="text">Get a notification when it's your move?</span>
		<span class="acts">
			<button type="button" class="btn btn-accent btn-sm" onclick={turnOn}>Turn on</button>
			<button type="button" class="btn btn-ghost btn-sm" onclick={setNotifyAsked}>No thanks</button>
		</span>
	</div>
{/if}

<style>
	.ask {
		position: fixed;
		top: max(0.5rem, env(safe-area-inset-top));
		left: 50%;
		translate: -50% 0;
		z-index: 90;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 0.65rem;
		width: max-content;
		max-width: min(calc(100vw - 1rem), 36rem);
		padding: 0.45rem 0.55rem 0.45rem 0.8rem;
		border: 2px solid var(--rule);
		border-radius: 0.75rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-hard-sm);
		font-family: var(--font-sans);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.acts {
		display: flex;
		gap: 0.35rem;
	}
	@media (max-width: 639px) {
		.acts .btn {
			min-height: 2.75rem;
		}
	}
</style>
