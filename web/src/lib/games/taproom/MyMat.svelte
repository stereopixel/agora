<!--
	Your mat: your dice (loose ones to pick up, or the coaster in front of you while drafting)
	and what a turn offers, as tiles that stay put. Answers to what is asked are in the prompt bar.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ActionBar from '#lib/design/ActionBar.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import Zone from '#lib/design/table/Zone.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import type { PublicView } from '#lib/engine/taproom.js';
	import Die from './Die.svelte';
	import { loose } from './plan.js';
	import type { Planner } from './planner.svelte.js';

	interface Props {
		placement: 'bottom' | 'side';
		plan: Planner;
		pub: PublicView | null;
		me: number;
		mat: Mat | null;
		name: string;
		avatar: string | null;
		prompt?: Snippet;
	}
	let { placement, plan, pub, me, mat, name, avatar, prompt }: Props = $props();
	const mine = $derived(pub?.players[me]);
	const side = $derived(placement === 'side');
	const drafting = $derived(pub?.phase === 'draft');
	const coaster = $derived(pub?.coasters[me] ?? []);
	const dice = $derived(mine ? loose(mine) : []);
	const placed = $derived(mine ? mine.dice.length - dice.length : 0);
</script>

{#snippet tray()}
	<div class="tray" aria-label={drafting ? 'The coaster in front of you' : 'Your dice'}>
		{#if drafting}
			{#each coaster as v, i (i)}
				<Die
					value={v}
					size={44}
					selected={plan.pick === i}
					label={`Take the ${v}`}
					onclick={plan.myMove ? () => plan.tapCoaster(i) : undefined}
				/>
			{:else}
				<span class="none">Waiting for the coaster</span>
			{/each}
		{:else}
			{#each dice as d (d.id)}
				<Die
					value={d.value}
					seat={d.white ? null : me}
					size={44}
					selected={plan.selected === d.id}
					label={`Die showing ${d.value}${plan.selected === d.id ? ', picked up' : ''}`}
					onclick={plan.myMove && !plan.mode ? () => plan.tapLoose(d) : undefined}
				/>
			{:else}
				<span class="none">{placed ? 'All dice are on the board' : 'No dice yet'}</span>
			{/each}
			{#if placed && dice.length}<span class="none">{placed} on the board</span>{/if}
		{/if}
	</div>
{/snippet}
{#snippet handView()}
	{#if side}
		<Zone
			title={drafting ? 'Coaster' : 'Your dice'}
			help="White dice come from the draft; your coloured dice come from your Servers. Tap one, then a glowing space."
		>
			{@render tray()}
		</Zone>
	{:else}
		{@render tray()}
	{/if}
{/snippet}
{#snippet costView(c: unknown)}<span class="text-xs tabular-nums">{c}</span>{/snippet}

<PlayerMat
	{placement}
	{mat}
	{name}
	{avatar}
	hand={handView}
	reset={pub ? `${pub.turn}:${pub.phase}` : undefined}
	{prompt}
>
	{#snippet actions()}
		<ActionBar items={plan.tiles} {costView} label="What you can do" grid={side} dense />
	{/snippet}
</PlayerMat>

<style>
	.tray {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		min-height: calc(44px + 0.5rem);
		padding: 0.25rem;
	}
	.none {
		font-size: 0.8rem;
		color: var(--ink-soft);
	}
</style>
