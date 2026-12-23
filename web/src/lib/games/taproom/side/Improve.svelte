<!--
	A phone's third tab: every tile, what improving it changes, and its price. (On a wide screen the
	price is on the tile itself.)
-->
<script lang="ts">
	import { TILES, TILE_NAME, type PublicView, type Tile } from '#lib/engine/taproom.js';
	import { TILE_TEXT } from '../data.js';
	import { paint } from '../paint.js';
	import { improveCost, upgradesFor } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';
	import ShopRow from './ShopRow.svelte';

	let { pub, me, plan }: { pub: PublicView; me: number; plan: Planner } = $props();
	const p = $derived(pub.players[me]);
	const left = $derived(TILES.filter((_, i) => !p.upgraded[i]));
	const ways = (t: Tile) => (plan.spending ? upgradesFor(plan.legal, t) : []);
	const cost = (t: Tile) => improveCost(t, ways(t).at(-1)?.returns ?? 0);
	function why(t: Tile): string | null {
		if (plan.marks.tiles.has(t) || ways(t).length) return null;
		if (pub.phase !== 'serve' || pub.serving !== me) return 'You improve tiles while you serve';
		return `${Math.max(1, cost(t) - p.thalers)} more Thalers needed`;
	}
</script>

<div class="grid gap-1.5">
	{#each left as t (t)}
		<ShopRow
			id="improve:{t}"
			tut="improve:{t}"
			art={paint.tile(t) ?? paint.card({ kind: 'table' })}
			name={t === 'tables' ? 'More tables' : TILE_NAME[t]}
			cost={plan.marks.tiles.has(t) ? null : cost(t)}
			pay="thaler"
			why={why(t)}
			on={plan.staged?.from === `tile:${t}` || plan.ways?.[0].from === `tile:${t}`}
			onclick={() => plan.improve(t)}
		>
			{TILE_TEXT[t].better}{pub.phase === 'bonus' ? '' : ', and a Noble'}
		</ShopRow>
	{:else}
		<p class="px-2 py-3 text-sm text-ink-soft">Every tile is improved.</p>
	{/each}
</div>
