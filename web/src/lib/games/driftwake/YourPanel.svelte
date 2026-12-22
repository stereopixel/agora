<!-- Your ship parts (one per socket over painted ship-bay schematic) and objectives. -->
<script lang="ts">
	import Zone from '#lib/design/table/Zone.svelte';
	import ShipPartCard from './ShipPartCard.svelte';
	import { RULES } from './data.js';
	import { paint } from './paint.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import { OBJECTIVES_ZONE, SHIP_PARTS_ZONE } from './zones.js';
	import type { PrivateView, PublicView } from '#lib/engine/driftwake.js';

	let {
		mine,
		priv,
		compact
	}: {
		mine: PublicView['players'][number] | undefined;
		priv: PrivateView | null | undefined;
		compact: boolean;
	} = $props();
	const art = useArt('driftwake');
</script>

<div class="flex flex-col gap-2">
	<Zone {...SHIP_PARTS_ZONE} note="{mine?.shipParts.length ?? 0} / {RULES.sockets}">
		<ul
			class="bay grid gap-1.5 rounded-lg p-1.5"
			class:grid-cols-2={!compact}
			style:--dw-bay={cssUrl(paint.shipBay(art()))}
		>
			{#each Array(RULES.sockets) as _, i (i)}
				<li><ShipPartCard id={mine?.shipParts[i] ?? null} {compact} empty="Empty socket" /></li>
			{/each}
		</ul>
	</Zone>
	{#if priv?.objectives.length}
		<Zone {...OBJECTIVES_ZONE}>
			<ul class="grid gap-1 text-sm">
				{#each priv.objectives as a (a.card)}
					<li class="amb rounded-md px-2 py-1" class:met={a.met}>
						<b>{RULES.objectives[a.id].name}</b>
						{#if a.met}<span class="text-xs font-semibold">· met</span>{/if}
						<span class="soft block text-xs">{RULES.objectives[a.id].text}</span>
					</li>
				{/each}
			</ul>
		</Zone>
	{/if}
</div>

<style>
	.bay {
		background:
			linear-gradient(180deg, rgb(12 18 32 / 0.52), rgb(12 18 32 / 0.68)),
			var(--dw-bay) center / cover no-repeat;
		border: 1px solid var(--plate-line, var(--line));
	}
	.amb {
		background: var(--plate-sunk, var(--surface-2));
	}
	.amb.met {
		box-shadow: inset 3px 0 0 var(--dw-prestige);
	}
	.soft {
		color: var(--on-plate-soft, var(--ink-soft));
	}
</style>
