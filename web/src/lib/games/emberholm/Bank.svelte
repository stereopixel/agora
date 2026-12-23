<!-- What the bank still holds, on the reference page. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/emberholm.js';
	import Resource from './Resource.svelte';
	import { plural } from './table.logic.js';

	let { pub, goods }: { pub: PublicView; goods: number } = $props();
	const ash = $derived(pub.ashfleet ?? null);
</script>

<section class="mt-8 mb-6">
	<h3 class="text-sm font-semibold">The bank</h3>
	<p class="mt-1 flex flex-wrap items-center gap-2 text-sm">
		{#each pub.bank.slice(0, goods) as n, r (r)}<Resource resource={r} count={n} size="sm" />{/each}
		<span class="ml-1 text-xs text-ink-soft">
			{ash
				? `Progress decks: Trade ${ash.decks[0]}, Politics ${ash.decks[1]}, Science ${ash.decks[2]} · ${plural(ash.shieldsLeft, 'Shield')} left`
				: `${pub.devDeck} development cards left`}
		</span>
	</p>
</section>
