<!--
	What your guard tapped on the board can do, in the bar: Activate, Promote, Move and Chase with
	their costs. One that can't be done keeps its place, faded, and says why when tapped.
-->
<script lang="ts">
	import { ASH_COSTS } from '#lib/engine/ashfleet.js';
	import { toast } from '#lib/design/toast.svelte.js';
	import PayCards from '../PayCards.svelte';
	import type { AshUi } from './controller.svelte.js';
	import { guardWhy, type AshCtx, type GuardAct } from './reasons.js';

	let { ui, ctx, corner }: { ui: AshUi; ctx: AshCtx; corner: number } = $props();
	const guard = $derived(ctx.pub.ashfleet?.guards[corner] ?? null);
	const ACTS: { id: GuardAct; label: string; cost?: readonly number[] }[] = [
		{ id: 'activate', label: 'Activate', cost: ASH_COSTS.activate },
		{ id: 'promote', label: 'Promote', cost: ASH_COSTS.promote },
		{ id: 'move', label: 'Move' },
		{ id: 'chase', label: 'Chase' }
	];
</script>

{#if guard}
	{#each ACTS as a (a.id)}
		{@const why = guardWhy(ctx, corner, guard, a.id)}
		<button
			class="btn-secondary act"
			aria-disabled={why ? 'true' : undefined}
			title={why}
			onclick={() => (why ? toast(`${a.label}: ${why}`, 'info') : ui.guardAct(corner, a.id))}
		>
			{a.label}
			{#if a.cost}<PayCards cost={a.cost} have={ctx.have} small />{/if}
		</button>
	{/each}
{/if}

<style>
	.act {
		display: inline-flex;
		height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		padding-inline: 0.8rem;
	}
	.act[aria-disabled] {
		opacity: 0.72;
	}
</style>
