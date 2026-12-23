<!-- What Thalers buy: the five Tavern cards, one of each an evening. (Tiles are improved where they are.) -->
<script lang="ts">
	import { KINDS, KIND_NAME, type PublicView } from '#lib/engine/taproom.js';
	import { STAFF_TEXT, tavernOf } from '../data.js';
	import { paint } from '../paint.js';
	import { buyable } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';
	import ShopRow from './ShopRow.svelte';

	let { pub, me, plan }: { pub: PublicView; me: number; plan: Planner } = $props();
	const p = $derived(pub.players[me]);
	const can = $derived(plan.spending ? buyable(plan.legal) : []);
	function why(i: number, cost: number): string | null {
		if (can.includes(KINDS[i])) return null;
		if (!pub.supply[i]) return 'None left';
		if (pub.phase !== 'serve' || pub.serving !== me) return 'You buy while you serve';
		if (p.bought[i]) return 'Bought this evening';
		if (p.thalers < cost) return `${cost - p.thalers} more Thalers needed`;
		return 'Not right now';
	}
</script>

<div class="grid gap-1.5" data-tut="staff-shop">
	{#each KINDS as kind, i (kind)}
		{@const card = tavernOf(kind)}
		<ShopRow
			id="staff:{kind}"
			tut="tavern:{kind}"
			art={paint.card({ kind })}
			name={KIND_NAME[kind]}
			vp={card.vp}
			cost={card.cost}
			pay="thaler"
			why={why(i, card.cost)}
			on={plan.staged?.from === `staff:${kind}`}
			onclick={() => plan.buy(kind)}
		>
			{STAFF_TEXT[kind]}
		</ShopRow>
	{/each}
</div>
