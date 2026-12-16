<!--
	Your guards (A5), on your mat: raising a new one (its cost, and why not when you can't), then
	one row per guard you have out, saying what it is and where, with every thing it could do as a
	button that stays put. A button you can't use says why when tapped. Hovering or focusing a row
	points the guard out on the board; Move and Chase hand over to the board.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import { ASH_COSTS, type Guard } from '#lib/engine/ashfleet.js';
	import type { Counts, PublicView } from '#lib/engine/emberholm.js';
	import Resource from '../Resource.svelte';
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

	/** The reason on show (a tapped button you can't use), and where. */
	let told = $state<{ key: string; text: string } | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function tell(key: string, text: string) {
		told = { key, text };
		clearTimeout(timer);
		timer = setTimeout(() => (told = null), 3000);
	}
	function act(c: number, g: Guard, what: Act) {
		const w = why(c, g, what);
		if (w) return tell(`${c}`, `${what[0].toUpperCase()}${what.slice(1)}: ${w}`);
		told = null;
		ui.guardAct(c, what);
		if (what === 'move' || what === 'chase') onboard?.();
	}
	function raise() {
		if (raiseWhy) return tell('raise', raiseWhy);
		told = null;
		ui.raise();
		onboard?.();
	}
	const ACTS: { id: Act; label: string; cost?: number[] }[] = [
		{ id: 'activate', label: 'Activate', cost: ASH_COSTS.activate },
		{ id: 'promote', label: 'Promote', cost: ASH_COSTS.promote },
		{ id: 'move', label: 'Move' },
		{ id: 'chase', label: 'Chase' }
	];
</script>

{#snippet cost(c: number[])}
	<span class="flex gap-0.5" aria-hidden="true">
		{#each c as n, r (r)}
			{#each Array(n) as _, k (k)}<Resource resource={r} size="sm" />{/each}
		{/each}
	</span>
{/snippet}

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
		<button
			class="act raise"
			class:blocked={!!raiseWhy}
			class:on={ui.target?.kind === 'raise'}
			aria-disabled={raiseWhy ? 'true' : undefined}
			aria-pressed={ui.target?.kind === 'raise'}
			aria-describedby={raiseWhy ? 'raise-why' : undefined}
			onclick={raise}
		>
			<img class="fig" src={paint.piece(art(), 'militia', me)} alt="" />
			{#if raiseWhy}<Icon name="lock" size={13} />{:else}<Icon name="plus" size={15} />{/if}
			<span class="font-semibold">Raise a militia</span>
			{@render cost(ASH_COSTS.guard)}
			<span class="ml-auto text-xs text-ink-soft">{of(1)} of 2 out</span>
		</button>
		{#if raiseWhy}<span id="raise-why" class="sr-only">{raiseWhy}</span>{/if}
		{#if told?.key === 'raise'}<p class="why" role="status">{told.text}</p>{/if}
	</div>

	{#if mine.length}
		<ul class="mt-2 space-y-1.5">
			{#each mine as { g, c } (c)}
				<li
					class="guard"
					class:active={g.active}
					class:spot={ui.spot === c}
					onpointerenter={() => (ui.spot = c)}
					onpointerleave={() => ui.spot === c && (ui.spot = null)}
					onfocusin={() => (ui.spot = c)}
					onfocusout={() => ui.spot === c && (ui.spot = null)}
				>
					<p class="flex items-baseline gap-1.5 text-sm">
						<img class="fig" src={paint.piece(art(), guardPiece(g.rank, g.active), me)} alt="" />
						<span class="font-semibold">{guardName(g.rank, g.active)}</span>
					</p>
					<p class="truncate text-xs text-ink-soft">{cornerPlace(pub, c)}</p>
					<div class="mt-1 grid grid-cols-4 gap-1">
						{#each ACTS as a (a.id)}
							{@const w = why(c, g, a.id)}
							<button
								class="act small"
								class:blocked={!!w}
								aria-disabled={w ? 'true' : undefined}
								aria-label="{a.label} this {guardName(g.rank, g.active).toLowerCase()}{w
									? `: ${w}`
									: ''}"
								onclick={() => act(c, g, a.id)}
							>
								<span class="text-xs font-semibold">{a.label}</span>
								{#if a.cost && !w}{@render cost(a.cost)}{/if}
							</button>
						{/each}
					</div>
					{#if told?.key === `${c}`}<p class="why" role="status">{told.text}</p>{/if}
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
	.act {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 0.75rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.2rem 0.6rem;
		color: var(--ink);
		font-size: 0.85rem;
	}
	.act:hover:not(.blocked) {
		border-color: var(--ink-soft);
	}
	.act:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.act.raise {
		width: 100%;
		justify-content: flex-start;
	}
	.act.on {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	.act.blocked {
		border-style: dashed;
		background: transparent;
		color: var(--ink-soft);
		cursor: help;
	}
	.act.small {
		flex-direction: column;
		gap: 0.1rem;
		padding: 0.15rem 0.2rem;
	}
	.guard {
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.4rem 0.5rem 0.5rem;
		transition: box-shadow 0.15s;
	}
	.guard.active {
		border-color: var(--ash-politics);
	}
	.guard.spot {
		box-shadow: 0 0 0 2px var(--accent);
	}
	/* the guard as its painted piece: standing when active, seated when idle */
	.fig {
		height: 2rem;
		width: auto;
		flex: none;
	}
	.why {
		margin-top: 0.35rem;
		border-radius: 0.5rem;
		background: var(--ink);
		padding: 0.3rem 0.55rem;
		color: var(--bg);
		font-size: 0.78rem;
	}
</style>
