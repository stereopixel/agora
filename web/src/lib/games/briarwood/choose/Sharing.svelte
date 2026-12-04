<!-- Choosing which glades pay or take part, a tap at a time. -->
<script lang="ts">
	import { tapShare } from '../plan.js';
	import type { Share } from '../table.types.js';
	import Choice from '#lib/design/Choice.svelte';

	let { share, busy }: { share: Share; busy: boolean } = $props();
</script>

<span
	class="flex flex-wrap items-center justify-center gap-1"
	role="group"
	aria-label={share.label}
>
	<span class="w-full text-center text-xs text-ink-soft">{share.label}: tap to change</span>
	{#each share.slots as slot (slot.glade)}
		{@const n = share.picks.filter((g) => g === slot.glade).length}
		{@const next = tapShare(share.picks, slot.glade, share.slots, share.fits)}
		<Choice
			class="px-3 tabular-nums"
			pressed={n > 0}
			label="Glade {slot.glade + 1}: {n} of {slot.cap}"
			disabled={busy || !next}
			onclick={() => next && share.set(next)}
		>
			Glade {slot.glade + 1} · {n}/{slot.cap}
		</Choice>
	{/each}
</span>
