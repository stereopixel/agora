<!--
	Your mat (M16): your `SeatPanel` head (carrying `data-mat-seat={me}` for FX), your dice tray
	(or coaster while drafting) with live Dishwasher +1 budget, and the Serve action shortcuts.
	Answers to what is asked live in `TurnBar`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ActionBar from '#lib/design/ActionBar.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import Zone from '#lib/design/table/Zone.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import { panelOf } from '#lib/design/table/panel.js';
	import type { PublicView } from '#lib/engine/taproom.js';
	import type { PublicProfile } from '#lib/profile/profile.svelte.js';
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
		profile?: PublicProfile | null;
		prompt?: Snippet;
	}
	let { placement, plan, pub, me, mat, name, avatar, profile = null, prompt }: Props = $props();
	const mine = $derived(pub?.players[me]);
	const side = $derived(placement === 'side');
	const drafting = $derived(pub?.phase === 'draft');
	const coaster = $derived(pub?.coasters[me] ?? []);
	const dice = $derived(mine ? loose(mine) : []);
	const placed = $derived(mine ? mine.dice.length - dice.length : 0);
	const dishCap = $derived(mine?.dishCap ?? 0);
</script>

{#snippet myHead(m: Mat)}
	<div data-mat-seat={me} data-tut="my-mat">
		<SeatPanel {...panelOf(m)} name="You" {avatar} {profile} you compact turn={plan.myMove} />
	</div>
{/snippet}

{#snippet tray()}
	<div
		class="tray"
		class:row={!side}
		class:coaster-bg={drafting}
		data-tut="dice-tray"
		aria-label={drafting ? 'The coaster in front of you' : 'Your dice'}
	>
		{#if drafting}
			{#each coaster as v, i (i)}
				<Die
					value={v}
					size={44}
					selected={plan.pick === i}
					tut={`coaster:${i}`}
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
					tut={`die:${d.id}`}
					label={`Die showing ${d.value}${plan.selected === d.id ? ', picked up' : ''}`}
					onclick={plan.myMove && !plan.mode ? () => plan.tapLoose(d) : undefined}
				/>
			{:else}
				<span class="none">{placed ? 'All dice are on the board' : 'No dice yet'}</span>
			{/each}
			{#if placed && dice.length}<span class="none num">{placed} on board</span>{/if}
			{#if dishCap > 0}
				<span class="dish num" data-tut="dishwasher-pill" title="Dishwasher +1 pip lifts remaining">
					Dishwasher {plan.remainingBoosts}/{dishCap}
				</span>
			{/if}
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
<PlayerMat
	{placement}
	{mat}
	{name}
	{avatar}
	head={myHead}
	hand={handView}
	reset={pub ? `${pub.turn}:${pub.phase}` : undefined}
	{prompt}
>
	{#snippet actions()}
		<ActionBar items={plan.tiles} label="What you can do" grid={side} />
	{/snippet}
</PlayerMat>

<style>
	.tray {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.45rem;
		min-height: calc(44px + 0.5rem);
		padding: 0.25rem;
	}
	.tray.coaster-bg {
		padding: 0.25rem 0.65rem;
		border-radius: 0.75rem;
		background:
			radial-gradient(circle at center, rgb(246 236 214 / 0.12), rgb(20 12 7 / 0.35)),
			url('/art/taproom/storybook/coaster.webp') center / 110px no-repeat;
	}
	.tray.row {
		flex-wrap: nowrap;
		overflow-x: auto;
	}
	.none {
		font-size: 0.8125rem;
		white-space: nowrap;
		color: var(--on-plate-soft, var(--ink-soft));
	}
	.dish {
		flex: none;
		margin-left: auto;
		border-radius: 999px;
		border: 1px solid var(--plate-line);
		background: var(--plate-sunk);
		padding: 0.1rem 0.5rem;
		font-size: 0.75rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--on-plate);
	}
</style>
