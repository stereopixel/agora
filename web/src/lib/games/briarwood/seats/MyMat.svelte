<!--
	Your mat: the prompt (when it isn't elsewhere), your faction, what you hold, your actions (or the
	move waiting for Confirm, in their place) and your faction's tracks or Edict.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ActionBar from '#lib/design/ActionBar.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import Zone from '#lib/design/table/Zone.svelte';
	import type { Mat } from '#lib/design/table/mat.js';
	import PickPreview from '../choose/PickPreview.svelte';
	import SetupChoices from '../choose/SetupChoices.svelte';
	import Extras from '../choose/Extras.svelte';
	import ConfirmCard from '#lib/design/ConfirmCard.svelte';
	import CardFace from '../CardFace.svelte';
	import FactionButton from '../faction/FactionButton.svelte';
	import Holdings from '../Holdings.svelte';
	import type { Planner } from '../turn/planner.svelte.js';
	import { ACTIONS_ZONE, FACTION_ZONE } from '../zones.js';
	import MyCards from './MyCards.svelte';
	import SeatPanel from '#lib/design/table/SeatPanel.svelte';
	import { FACTION_NAME } from '../data.js';
	import { ART, portraitOf } from '../px.js';
	import { seatPanel } from './panel.js';

	import type { PublicProfile } from '#lib/profile/profile.svelte.js';

	interface Props {
		p: Planner;
		placement: 'bottom' | 'side';
		mat: Mat | null;
		name: (seat: number) => string;
		avatar: string | null | undefined;
		profile?: PublicProfile | null;
		prompt: Snippet | undefined;
		/** Opens your faction board. */
		onfaction: () => void;
	}
	let { p, placement, mat, name, avatar, profile = null, prompt, onfaction }: Props = $props();
	const side = $derived(placement === 'side');
	const faction = $derived(p.faction);
	/** The warriors in the move being planned, to send fewer. */
	const counter = $derived(
		p.step ? { n: p.step.count, max: p.countMax, set: p.setCount, unit: 'warriors' } : null
	);
	/** While a move waits for your confirm it takes the actions' row, so your hand stays. */
	const swapped = $derived(!p.choosing && (!!p.move || p.hasExtras) && !(p.chooserOpen && !side));
</script>

{#snippet myFaction()}
	{#if faction}
		<FactionButton {faction} seat={p.me} short={!side} onclick={onfaction} />
	{/if}
{/snippet}
{#snippet hand()}
	<MyCards {p} {side} />
{/snippet}
{#snippet head(m: Mat)}
	<div data-tut="seat:{p.me}">
		<SeatPanel
			{...seatPanel(m)}
			name="You"
			{avatar}
			{profile}
			you
			compact
			turn={p.myTurn}
			faction={faction ? FACTION_NAME[faction] : undefined}
			onfaction={faction ? onfaction : undefined}
			portrait={faction ? ART.href(portraitOf(faction)) : null}
			class="mb-2"
		/>
	</div>
{/snippet}
{#snippet holdings()}
	<div data-tut="my-holdings">
		<Holdings
			pub={p.pub}
			seat={p.me}
			me={p.me}
			compact={false}
			pile={p.pile}
			edictPlan={p.edictPlan}
		/>
	</div>
{/snippet}
{#snippet aside()}
	{#if side && faction}
		<Zone {...FACTION_ZONE[faction]}>{@render holdings()}</Zone>
	{:else}
		{@render holdings()}
	{/if}
{/snippet}
{#snippet used()}
	<ul class="flex shrink-0 flex-wrap justify-center gap-1.5" aria-label="Cards used">
		{#each p.move?.faces ?? [] as c (c.card)}<li class="w-24">
				<CardFace face={c.face} small />
			</li>{/each}
	</ul>
{/snippet}
{#snippet card(roomy: boolean)}
	<ConfirmCard
		move={p.move}
		count={counter}
		{roomy}
		faces={p.move?.faces.length ? used : undefined}
	>
		<Extras {p} {name} />
	</ConfirmCard>
{/snippet}
{#snippet chooser()}
	{#if p.choosing}
		<div class="flex h-full min-h-0 flex-col items-center gap-2 overflow-y-auto">
			<!-- beside the board the choices top your column; only what they say goes here -->
			{#if !side}<SetupChoices {p} />{/if}
			<PickPreview {p} {name} />
		</div>
	{:else}
		{@render card(false)}
	{/if}
{/snippet}
{#snippet bar()}
	<ActionBar items={p.tiles} label="What you can do" grid={side} dense />
{/snippet}

<PlayerMat
	{placement}
	extra={faction && !side ? myFaction : undefined}
	{mat}
	name={name(p.me)}
	{avatar}
	{hand}
	aside={faction ? aside : undefined}
	float={chooser}
	floating={p.chooserOpen && (!side || (p.choosing && !!p.move))}
	floatIn="mat"
	{prompt}
	head={side ? head : undefined}
>
	{#snippet actions()}
		<div class="relative w-full">
			<div class:invisible={swapped} inert={swapped}>
				{#if side}
					<Zone {...ACTIONS_ZONE}>{@render bar()}</Zone>
				{:else}
					<div class="border-t border-line pt-1.5">{@render bar()}</div>
				{/if}
			</div>
			{#if swapped}
				<div class="absolute inset-0 flex flex-col px-1">
					{@render card(side)}
				</div>
			{/if}
		</div>
	{/snippet}
</PlayerMat>
