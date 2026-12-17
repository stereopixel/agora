<!--
	Your Ashfleet city on your mat (wide screens), as compact tiles: the three improvement tracks
	(level pips, the next level and its cost), your guards as chips beside "Raise a militia" and
	the palisade, a row for a picked guard's actions when one is selected, and your progress cards
	always visible below. Details live in tips (hover or tap a name); a tapped button you can't use
	says why in a bubble. Phones get the full `City` in a sheet.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import {
		ASH_COSTS,
		HELD_LIMIT,
		MAX_LEVEL,
		PALISADES,
		PROGRESS_NAMES,
		RANK_NAMES,
		TRACK_GOOD,
		TRACK_NAMES,
		TRACKS,
		type Track
	} from '#lib/engine/ashfleet.js';
	import type { Counts, PublicView } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import Resource from '../Resource.svelte';
	import { guardPiece, paint } from '../paint.js';
	import { GUARDS_TEXT, cornerPlace, guardName, trackText } from '../explain.js';
	import type { AshUi } from './controller.svelte.js';
	import {
		cardWhy,
		guardWhy,
		guardsOf,
		improveCost,
		improveWhy,
		palisadeWhy,
		palisadesOut,
		raiseWhy,
		type AshCtx,
		type GuardAct
	} from './reasons.js';
	import { PROGRESS_TRACK } from './tracks.js';

	interface Props {
		ui: AshUi;
		pub: PublicView;
		me: number;
		have: Counts;
		busy: boolean;
		myTurn: boolean;
		name: (seat: number) => string;
	}
	let { ui, pub, me, have, busy, myTurn, name }: Props = $props();
	const ctx = $derived<AshCtx>({ pub, me, have, busy, myTurn, moves: ui.moves });
	const art = useArt('emberholm');
	const view = $derived(pub.ashfleet!);
	const mine = $derived(view.players[me]);
	const guards = $derived(guardsOf(ctx));
	const held = $derived(ui.mine?.held ?? []);
	const rw = $derived(raiseWhy(ctx));
	const pw = $derived(palisadeWhy(ctx));

	/** The guard picked (its actions show below the guards row, and the board points it out). */
	let picked = $state<number | null>(null);
	const sel = $derived(guards.find((x) => x.c === picked) ?? null);
	$effect(() => {
		if (picked !== null && (!sel || !myTurn)) picked = null;
	});
	$effect(() => {
		ui.spot = picked;
		return () => (ui.spot = null);
	});

	/** A reason on show (a tapped button you can't use). */
	let told = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function tell(text: string) {
		told = text;
		clearTimeout(timer);
		timer = setTimeout(() => (told = null), 3000);
	}
	/** Runs `go` if `why` is null, else says why. */
	function attempt(why: string | null, label: string, go: () => void) {
		if (why) return tell(`${label}: ${why}`);
		told = null;
		go();
	}
	const metropolisOf = (i: number) => {
		const c = view.metropolises[i];
		return c === null ? null : (pub.buildings[c]?.owner ?? null);
	};
	const ACTS: { id: GuardAct; label: string; cost?: number[] }[] = [
		{ id: 'activate', label: 'Activate', cost: ASH_COSTS.activate },
		{ id: 'promote', label: 'Promote', cost: ASH_COSTS.promote },
		{ id: 'move', label: 'Move' },
		{ id: 'chase', label: 'Chase' }
	];
</script>

<!-- one card per good, or (four or more: a level 4 or 5 improvement) one card per kind with its
     count, so the cost always fits its tile -->
{#snippet cost(c: number[])}
	<span class="cost flex items-center gap-px" aria-hidden="true">
		{#if c.reduce((a, b) => a + b, 0) > 3}
			{#each c as n, r (r)}
				{#if n}<Resource resource={r} size="sm" /><span class="times">×{n}</span>{/if}
			{/each}
		{:else}
			{#each c as n, r (r)}
				{#each Array(n) as _, k (k)}<Resource resource={r} size="sm" />{/each}
			{/each}
		{/if}
	</span>
{/snippet}

<div class="wrap">
	<div class="city">
		<!-- the three tracks -->
		<div class="grid grid-cols-3 gap-1.5" role="group" aria-label="Improvements">
			{#each TRACKS as t, i (t)}
				{@const level = mine.levels[i]}
				{@const why = improveWhy(ctx, t)}
				{@const holder = metropolisOf(i)}
				<div class="track" style="--c: var(--ash-{t})">
					<span class="flex items-center gap-1">
						<img class="ticon flex-none" src={paint.part(art(), `event-${t}`)} alt="" />
						<Tip text={trackText(t, level)}>
							<span class="name">{TRACK_NAMES[t]}</span>
						</Tip>
						{#if holder !== null}
							<span
								class="ml-auto"
								title="{holder === me ? 'Your' : `${name(holder)}'s`} metropolis"
							>
								<SeatMark seat={holder} size={10} />
							</span>
						{/if}
					</span>
					<span class="levels" aria-label="level {level} of {MAX_LEVEL}">
						{#each Array(MAX_LEVEL) as _, l (l)}
							<span class="lv" class:on={l < level} class:ab={l === 2} class:top={l >= 3}></span>
						{/each}
					</span>
					<button
						class="go"
						class:blocked={!!why}
						aria-label="{TRACK_NAMES[t]} to level {level + 1}{why ? `: ${why}` : ''}"
						onclick={() => attempt(why, TRACK_NAMES[t], () => ui.improve(t as Track))}
					>
						{#if level >= MAX_LEVEL}
							<span class="text-xs font-semibold">Complete</span>
						{:else}
							<span class="text-xs font-semibold">L{level + 1}</span>
							{@render cost(improveCost(ctx, t))}
						{/if}
					</button>
				</div>
			{/each}
		</div>

		<!-- guards and the palisade -->
		<div class="row wrap-row" role="group" aria-label="Guards" data-guards>
			<Tip text={GUARDS_TEXT} label="About guards"><Icon name="shield" size={16} /></Tip>
			{#each guards as { g, c } (c)}
				<button
					class="chip guard"
					class:active={g.active}
					class:on={picked === c}
					aria-pressed={picked === c}
					aria-label="{guardName(g.rank, g.active)} {cornerPlace(pub, c)}"
					onclick={() => (picked = picked === c ? null : c)}
				>
					<img class="fig" src={paint.piece(art(), guardPiece(g.rank, g.active), me)} alt="" />
					<span class="text-[0.7rem] font-semibold" aria-hidden="true">
						{g.active ? 'active' : 'idle'}
					</span>
				</button>
			{/each}
			<button
				class="chip"
				class:blocked={!!rw}
				class:on={ui.target?.kind === 'raise'}
				aria-disabled={rw ? 'true' : undefined}
				aria-label="Raise a militia{rw ? `: ${rw}` : ''}"
				onclick={() => attempt(rw, 'Raise a militia', () => ui.raise())}
			>
				<img class="fig" src={paint.piece(art(), 'militia', me)} alt="" />
				<Icon name={rw ? 'lock' : 'plus'} size={13} />
				{@render cost(ASH_COSTS.guard)}
			</button>
			<button
				class="chip ml-auto"
				class:blocked={!!pw}
				aria-disabled={pw ? 'true' : undefined}
				aria-label="Palisade, {palisadesOut(ctx)} of {PALISADES}{pw ? `: ${pw}` : ''}"
				onclick={() => attempt(pw, 'Palisade', () => ui.palisade())}
			>
				<img class="fig wide" src={paint.part(art(), 'palisade')} alt="" />
				<span class="text-xs font-semibold">Palisade</span>
				{@render cost(ASH_COSTS.palisade)}
			</button>
		</div>

		<!-- the picked guard's actions -->
		{#if sel}
			<div class="row" role="group" aria-label="{guardName(sel.g.rank, sel.g.active)} actions">
				{#each ACTS as a (a.id)}
					{@const why = guardWhy(ctx, sel.c, sel.g, a.id)}
					<button
						class="chip grow"
						class:blocked={!!why}
						aria-disabled={why ? 'true' : undefined}
						aria-label="{a.label} the {RANK_NAMES[sel.g.rank].toLowerCase()}{why ? `: ${why}` : ''}"
						onclick={() =>
							attempt(why, a.label, () => {
								ui.guardAct(sel.c, a.id);
								picked = null;
							})}
					>
						<span class="text-xs font-semibold">{a.label}</span>
						{#if a.cost && !why}{@render cost(a.cost)}{/if}
					</button>
				{/each}
				<button class="chip" aria-label="Done with this guard" onclick={() => (picked = null)}>
					<Icon name="close" size={14} />
				</button>
			</div>
		{/if}

		<!-- your progress cards -->
		<div class="row wrap-row" role="group" aria-label="Progress cards">
			<span class="flex-none text-xs text-ink-soft tabular-nums" aria-label="Progress cards">
				{held.length}/{HELD_LIMIT}
			</span>
			{#each held as h (h.card)}
				{@const why = cardWhy(ctx, h.card, h.kind)}
				{@const t = h.kind ? PROGRESS_TRACK[h.kind] : 'science'}
				<button
					class="chip card"
					class:blocked={!!why}
					style="--c: var(--ash-{t})"
					aria-disabled={why ? 'true' : undefined}
					aria-label="{h.kind ? PROGRESS_NAMES[h.kind] : 'Card'}: open card{why ? ` (${why})` : ''}"
					onclick={() => h.kind && (ui.viewing = { card: h.card, kind: h.kind })}
				>
					<img
						class="thumb"
						src={paint.card(art(), h.kind ?? `back-${t}`)}
						alt=""
						draggable="false"
					/>
					<span class="truncate text-xs font-semibold">
						{h.kind ? PROGRESS_NAMES[h.kind] : '?'}
					</span>
				</button>
			{:else}
				<span class="text-xs text-ink-soft">
					No progress cards yet: improve a track to draw them.
				</span>
			{/each}
		</div>
		{#if told}<p class="why" role="status">{told}</p>{/if}
	</div>
</div>

<style>
	.city {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	/* the aside grows into the mat's spare width (PlayerMat); so do the tiles */
	.wrap {
		container-type: inline-size;
	}
	.ticon {
		width: 18px;
		height: 18px;
	}
	.track {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.2rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		border-top: 3px solid var(--c);
		background: var(--surface);
		padding: 0.3rem 0.4rem 0.35rem;
		color: var(--ink);
	}
	.name {
		font-size: 0.8rem;
		font-weight: 650;
		text-decoration: underline dotted;
		text-underline-offset: 2px;
	}
	.levels {
		display: flex;
		gap: 0.18rem;
	}
	.lv {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 0.15rem;
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
	}
	.lv.ab {
		border-radius: 999px;
	}
	.lv.top {
		transform: rotate(45deg) scale(0.85);
	}
	.lv.on {
		background: var(--c);
		box-shadow: none;
	}
	.row {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.35rem;
	}
	.wrap-row {
		flex-wrap: wrap;
	}
	.go,
	.chip {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: 0.7rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.15rem 0.45rem;
		color: var(--ink);
	}
	.go {
		min-height: 2.5rem;
	}
	.chip {
		min-width: 2.75rem;
	}
	.chip.grow {
		flex: 1;
		flex-direction: column;
		gap: 0.05rem;
	}
	.go:hover:not(.blocked),
	.chip:hover:not(.blocked) {
		border-color: var(--ink-soft);
	}
	.go:focus-visible,
	.chip:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.blocked {
		border-style: dashed;
		background: transparent;
		color: var(--ink-soft);
		cursor: help;
	}
	.chip.on {
		border-color: var(--accent);
		background: var(--accent-soft);
	}
	/* the painted pieces: a guard as itself (standing active, seated idle), the palisade */
	.fig {
		height: 1.9rem;
		width: auto;
		flex: none;
	}
	.fig.wide {
		height: 1.4rem;
	}
	.guard.active {
		border-color: var(--ash-politics);
	}
	.card {
		max-width: 8rem;
		gap: 0.35rem;
		border-left: 4px solid var(--c);
		padding-left: 0.25rem;
	}
	.thumb {
		height: 2.1rem;
		aspect-ratio: 2 / 3;
		flex: none;
		border-radius: 0.2rem;
		object-fit: cover;
	}
	.times {
		margin-left: 0.1rem;
		font-size: 0.75rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
	}
	.go {
		max-width: 100%;
		overflow: hidden;
	}
	.why {
		position: absolute;
		inset: auto 0 calc(100% + 4px) 0;
		z-index: 5;
		border-radius: 0.5rem;
		background: var(--ink);
		padding: 0.3rem 0.55rem;
		color: var(--bg);
		font-size: 0.78rem;
		box-shadow: var(--shadow-float);
	}
	@container (min-width: 34rem) {
		.city {
			gap: 0.6rem;
		}
		.city > .grid {
			gap: 0.6rem;
		}
		.track {
			gap: 0.35rem;
			padding: 0.45rem 0.6rem 0.55rem;
		}
		.ticon {
			width: 24px;
			height: 24px;
		}
		.name {
			font-size: 1.05rem;
		}
		.levels {
			gap: 0.35rem;
		}
		.lv {
			width: 0.95rem;
			height: 0.95rem;
		}
		.go {
			min-height: 3rem;
			gap: 0.45rem;
		}
		.go .text-xs,
		.chip .text-xs {
			font-size: 0.85rem;
		}
		.chip {
			min-height: 3rem;
			padding-inline: 0.6rem;
		}
		.cost {
			zoom: 1.35;
		}
		.fig {
			height: 2.3rem;
		}
	}
</style>
