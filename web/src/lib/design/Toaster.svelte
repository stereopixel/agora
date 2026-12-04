<script lang="ts">
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from './Icon.svelte';
	import { toasts } from './toast.svelte.js';

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const look = {
		info: { icon: 'info', cls: 'text-accent' },
		good: { icon: 'check', cls: 'text-good' },
		warn: { icon: 'alert', cls: 'text-danger' }
	} as const;
</script>

<div
	class="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[100] flex flex-col items-center gap-2 px-4 sm:top-4 sm:bottom-auto"
	role="status"
	aria-live="polite"
>
	{#each toasts as t (t.id)}
		<div
			class="flex max-w-[min(100%,28rem)] items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-ink shadow-float"
			in:fly={{ y: 12, duration: 200 * motion }}
			out:fly={{ y: 8, duration: 150 * motion }}
			animate:flip={{ duration: 200 * motion }}
		>
			<Icon name={look[t.tone].icon} size={18} class={look[t.tone].cls} />
			{t.text}
		</div>
	{/each}
</div>
