<!--
	Your mat: your hand, your actions and, in a column beside the board, your shipParts and
	objectives, each in its own named area. A decision (`choose/Decision.svelte`) floats over the
	board below it; beside the board the table puts it above the prompt.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Hand from '#lib/design/Hand.svelte';
	import PlayerMat from '#lib/design/table/PlayerMat.svelte';
	import Zone from '#lib/design/table/Zone.svelte';
	import type { PrivateView, PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import YourPanel from '../YourPanel.svelte';
	import Decision from '../choose/Decision.svelte';
	import { KIND_TEXT, crewOf, faceName, kindOf } from '../data.js';
	import type { Look } from '../look/look.svelte.js';
	import type { matFor } from '../mat.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import { HAND_ZONE } from '../zones.js';
	import MyActions from './MyActions.svelte';

	interface Props {
		placement: 'bottom' | 'side';
		plan: Planner;
		pub: PublicView | null;
		priv: PrivateView | null;
		me: number;
		mat: ReturnType<typeof matFor> | null;
		name: (seat: number) => string;
		avatar: string | null;
		busy: boolean;
		/** The hand wraps into rows (a column beside the board). */
		rows: boolean;
		/** The prompt, when it sits in the mat. */
		prompt?: Snippet;
		look: Look;
	}
	let { placement, plan, pub, priv, me, mat, name, avatar, busy, rows, prompt, look }: Props =
		$props();
	const mine = $derived(pub?.players[me]);
	const side = $derived(placement === 'side');
	/** Below the board the decision floats over its bottom edge. */
	const floating = $derived(!side && (plan.composing || !!plan.shown || !!plan.move));
	const cardText = (face: number) => {
		const kind = kindOf(face);
		return kind ? KIND_TEXT[kind] : (crewOf(face)?.text ?? '');
	};
</script>

{#snippet ship()}
	<button
		type="button"
		class="btn-quiet h-11 min-w-11 px-1 text-xs"
		onclick={() => look.openShip(me)}
	>
		Ship
	</button>
{/snippet}
{#snippet cards()}
	<Hand
		cards={priv?.hand ?? []}
		key={(c) => c.card}
		label={(c) => faceName(c.face)}
		enabled={plan.playable}
		selected={(c) => plan.picked.card === c.card}
		active={plan.onFloor}
		onpick={plan.tapCard}
		onread={(c) => look.read({ face: c.face })}
		tip={(c) => cardText(c.face)}
		{rows}
	>
		{#snippet face(c)}<div class="w-full" data-tut="card-{c.face}">
				<CardFace face={c.face} />
			</div>{/snippet}
	</Hand>
{/snippet}
{#snippet choosing()}<Decision {plan} {pub} {me} {name} {busy} roomy={false} />{/snippet}
{#snippet handView()}
	<div data-tut="my-hand">
		{#if side}
			<Zone {...HAND_ZONE} note="{priv?.hand.length ?? 0} / {mine?.handLimit ?? 0}">
				{@render cards()}
			</Zone>
		{:else}
			{@render cards()}
		{/if}
	</div>
{/snippet}
{#snippet asideView()}<YourPanel {mine} {priv} compact />{/snippet}

<div class={side ? 'flex min-h-0 flex-1 flex-col' : 'w-full'} data-tut="my-mat">
	<PlayerMat
		{placement}
		{mat}
		name={name(me)}
		{avatar}
		hand={handView}
		aside={side ? asideView : undefined}
		float={floating ? choosing : undefined}
		{floating}
		reset={pub?.seq}
		{prompt}
		extra={ship}
	>
		{#snippet actions()}<MyActions {plan} {side} />{/snippet}
	</PlayerMat>
</div>
