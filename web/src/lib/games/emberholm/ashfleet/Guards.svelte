<!--
	Your guards (A5), on your mat: raising a new one (its cost, and why not when you can't), then
	one row per guard you have out, saying what it is and where, with every thing it could do as an
	`ActionTile` that stays put. Costs stay visible even when blocked (with lacking chips faded),
	affordable paid actions glow in the accent, and free/utility actions show a crisp solid border.
	Hovering or focusing a row points the guard out on the board; Move and Chase hand over to the board.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import ActionTile from '#lib/design/ActionTile.svelte';
	import type { ActionItem } from '#lib/design/ActionBar.svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import { ASH_COSTS, type Guard } from '#lib/engine/ashfleet.js';
	import type { Counts, PublicView } from '#lib/engine/emberholm.js';
	import { costTokens } from '../CostChips.svelte';
	import { GUARDS_TEXT, cornerPlace, guardName } from '../explain.js';
	import { useArt } from '#lib/skins/art.js';
	import { guardPiece, paint } from '../paint.js';
	import type { AshUi } from './controller.svelte.js';
	import {
		guardWhy,
		guardsOf,
		raiseWhy as raiseWhyOf,
		type AshCtx,
		type GuardAct
	} from './reasons.js';

	interface Props {
		ui: AshUi;
		pub: PublicView;
		me: number;
		have: Counts;
		busy: boolean;
		myTurn: boolean;
		/** Called after a button that needs the board (the sheet closes so the board shows). */
		onboard?: () => void;
	}
	let { ui, pub, me, have, busy, myTurn, onboard }: Props = $props();
	const ctx = $derived<AshCtx>({ pub, me, have, busy, myTurn, moves: ui.moves });
	const art = useArt('emberholm');
	const view = $derived(pub.ashfleet!);
	const mine = $derived(guardsOf(ctx));
	const of = (rank: number) => mine.filter((m) => m.g.rank === rank).length;
	const raiseWhy = $derived(raiseWhyOf(ctx));
	type Act = GuardAct;
	const why = (c: number, g: Guard, what: Act) => guardWhy(ctx, c, g, what);

	const feedback = useBlockedFeedback(3000);

	function handleTap(item: ActionItem) {
		if (item.why) return feedback.tell(item.id, item.why);
		feedback.clear();
		item.onclick();
	}

	const raiseItem = $derived<ActionItem>({
		id: 'ash-raise',
		label: 'Raise a militia',
		art: paint.piece(art(), 'militia', me),
		tokens: costTokens(ASH_COSTS.guard, have, art()),
		note: `${of(1)} of 2 out`,
		why: raiseWhy,
		on: ui.target?.kind === 'raise',
		onclick: () => {
			ui.raise();
			onboard?.();
		}
	});

	const ACTS: { id: Act; label: string; cost?: number[] }[] = [
		{ id: 'activate', label: 'Activate', cost: ASH_COSTS.activate },
		{ id: 'promote', label: 'Promote', cost: ASH_COSTS.promote },
		{ id: 'move', label: 'Move' },
		{ id: 'chase', label: 'Chase' }
	];

	function guardItem(c: number, g: Guard, a: (typeof ACTS)[number]): ActionItem {
		const w = why(c, g, a.id);
		return {
			id: `guard-${c}-${a.id}`,
			label: a.label,
			tokens: a.cost ? costTokens(a.cost, have, art()) : undefined,
			why: w ? `${a.label}: ${w}` : null,
			onclick: () => {
				ui.guardAct(c, a.id);
				if (a.id === 'move' || a.id === 'chase') onboard?.();
			}
		};
	}

	function canAct(c: number, g: Guard): boolean {
		return ACTS.some((a) => !why(c, g, a.id));
	}
</script>

<section aria-labelledby="ash-guards" data-guards>
	<h4 id="ash-guards" class="flex items-center gap-1.5 text-sm font-semibold">
		<Icon name="shield" size={15} />
		<span>Guards</span>
		<Tip text={GUARDS_TEXT} label="About guards"><Icon name="info" size={15} /></Tip>
		<span class="ml-auto text-xs font-normal text-ink-soft tabular-nums">
			strength {view.players[me].strength} active
		</span>
	</h4>

	<div class="relative mt-2">
		<ActionTile
			item={raiseItem}
			variant="compact"
			toldText={feedback.told?.id === raiseItem.id ? feedback.told.text : null}
			ontap={handleTap}
			class="raise-tile"
		/>
	</div>

	{#if mine.length}
		<ul class="mt-2 space-y-1.5">
			{#each mine as { g, c } (c)}
				{@const ready = canAct(c, g)}
				<li
					class="guard"
					class:active={g.active}
					class:ready
					class:spot={ui.spot === c}
					onpointerenter={() => (ui.spot = c)}
					onpointerleave={() => ui.spot === c && (ui.spot = null)}
					onfocusin={() => (ui.spot = c)}
					onfocusout={() => ui.spot === c && (ui.spot = null)}
				>
					<p class="flex items-center gap-1.5 text-sm">
						<img class="fig" src={paint.piece(art(), guardPiece(g.rank, g.active), me)} alt="" />
						<span class="font-semibold">{guardName(g.rank, g.active)}</span>
						{#if ready}
							<span class="ready-dot" title="Can act this turn" aria-label="Ready"></span>
						{/if}
						<span class="ml-auto truncate text-xs text-ink-soft">{cornerPlace(pub, c)}</span>
					</p>
					<div class="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
						{#each ACTS as a (a.id)}
							{@const item = guardItem(c, g, a)}
							<span class="relative flex">
								<ActionTile
									{item}
									variant="compact"
									toldText={feedback.told?.id === item.id ? feedback.told.text : null}
									ontap={handleTap}
								/>
							</span>
						{/each}
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="mt-1.5 text-xs text-ink-soft">
			No guards yet. Raise a militia on a free corner joined to your roads, then activate it so it
			counts when the fleet lands.
		</p>
	{/if}
</section>

<style>
	:global(.raise-tile) {
		flex-direction: row !important;
		justify-content: space-between !important;
		padding-inline: 0.65rem !important;
	}
	.guard {
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.45rem 0.55rem 0.55rem;
		transition:
			box-shadow 0.15s,
			border-color 0.15s;
	}
	.guard.active {
		border-color: var(--ash-politics);
	}
	.guard.spot {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.ready-dot {
		width: 0.45rem;
		height: 0.45rem;
		flex: none;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 6px var(--accent);
	}
	/* the guard as its painted piece: standing when active, seated when idle */
	.fig {
		height: 2rem;
		width: auto;
		flex: none;
	}
</style>
