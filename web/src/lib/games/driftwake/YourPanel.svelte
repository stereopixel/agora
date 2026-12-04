<!-- Your modules (one per socket) and ambitions: the "Yours" panel and the side mat's aside. -->
<script lang="ts">
	import Zone from '#lib/design/table/Zone.svelte';
	import ModuleCard from './ModuleCard.svelte';
	import { RULES } from './data.js';
	import { AMBITIONS_ZONE, MODULES_ZONE } from './zones.js';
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
</script>

<div class="flex flex-col gap-2">
	<Zone {...MODULES_ZONE} note="{mine?.modules.length ?? 0} / {RULES.sockets}">
		<ul class="grid gap-1.5" class:grid-cols-2={!compact}>
			{#each Array(RULES.sockets) as _, i (i)}
				<li><ModuleCard id={mine?.modules[i] ?? null} {compact} empty="Empty socket" /></li>
			{/each}
		</ul>
	</Zone>
	{#if priv?.ambitions.length}
		<Zone {...AMBITIONS_ZONE}>
			<ul class="grid gap-1 text-sm">
				{#each priv.ambitions as a (a.card)}
					<li class="amb rounded-md px-2 py-1" class:met={a.met}>
						<b>{RULES.ambitions[a.id].name}</b>
						{#if a.met}<span class="text-xs font-semibold">· met</span>{/if}
						<span class="block text-xs text-ink-soft">{RULES.ambitions[a.id].text}</span>
					</li>
				{/each}
			</ul>
		</Zone>
	{/if}
</div>

<style>
	.amb {
		background: var(--surface-2);
	}
	.amb.met {
		box-shadow: inset 3px 0 0 var(--accent);
	}
</style>
