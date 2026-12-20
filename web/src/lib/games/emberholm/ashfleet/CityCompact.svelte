<!--
	Your Ashfleet city on your mat (wide screens):
	  1. Three improvement tracks (Trade, Politics, Science) in a tight 3-col grid with stacked
	     level + cost buttons so nothing ever overflows horizontally.
	  2. Spacious 2-column build tiles for "Raise militia" and "Palisade" matching `ActionBar`'s
	     roomy tiles (contained piece artwork, label, count, CostChips, reserved ready glow).
	  3. Your deployed Guards as clean labelled cards; tapping one opens its 4 actions in a 2×2
	     grid (costs always visible with lacking chips faded).
	  4. Your Progress cards as full-art `EmberCard` cards in a readable 2-column grid with
	     playable glow.
	Design rule: zero horizontal scrollbars anywhere.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import {
		ASH_COSTS,
		HELD_LIMIT,
		MAX_LEVEL,
		PALISADES,
		PROGRESS_NAMES,
		RANK_NAMES,
		TRACK_NAMES,
		TRACKS,
		type Guard,
		type Track
	} from '#lib/engine/ashfleet.js';
	import type { Counts, PublicView } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import CostChips from '../CostChips.svelte';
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
	const militiaOut = $derived(guards.filter((m) => m.g.rank === 1).length);
	const held = $derived(ui.mine?.held ?? []);
	const rw = $derived(raiseWhy(ctx));
	const pw = $derived(palisadeWhy(ctx));

	/** The guard picked (its actions show below the guards grid, and the board points it out). */
	let picked = $state<number | null>(null);
	const sel = $derived(guards.find((x) => x.c === picked) ?? null);
	$effect(() => {
		if (picked !== null && (!sel || !myTurn)) picked = null;
	});
	$effect(() => {
		ui.spot = picked;
		return () => (ui.spot = null);
	});

	const feedback = useBlockedFeedback(3000);
	function attempt(id: string, why: string | null, label: string, go: () => void) {
		if (why) return feedback.tell(id, `${label}: ${why}`);
		feedback.clear();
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
	const guardCanAct = (c: number, g: Guard) => ACTS.some((a) => !guardWhy(ctx, c, g, a.id));
</script>

<div class="wrap">
	<div class="city">
		<!-- 1. The three improvement tracks -->
		<div class="tracks" role="group" aria-label="Improvements">
			{#each TRACKS as t, i (t)}
				{@const level = mine.levels[i]}
				{@const why = improveWhy(ctx, t)}
				{@const holder = metropolisOf(i)}
				<div class="track" style="--c: var(--ash-{t})">
					<span class="track-head">
						<img class="ticon" src={paint.part(art(), `event-${t}`)} alt="" />
						<Tip text={trackText(t, level)}>
							<span class="tname">{TRACK_NAMES[t]}</span>
						</Tip>
						{#if holder !== null}
							<span
								class="ml-auto shrink-0"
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
						type="button"
						class="go"
						class:ready={!why && level < MAX_LEVEL}
						class:blocked={!!why}
						aria-disabled={why ? 'true' : undefined}
						aria-label="{TRACK_NAMES[t]} to level {level + 1}{why ? `: ${why}` : ''}"
						onclick={() => attempt(`tr-${t}`, why, TRACK_NAMES[t], () => ui.improve(t as Track))}
					>
						{#if level >= MAX_LEVEL}
							<span class="text-xs font-semibold">Done</span>
						{:else}
							<span class="text-xs font-semibold">Lv {level + 1}</span>
							<CostChips cost={improveCost(ctx, t)} {have} dense />
						{/if}
					</button>
				</div>
			{/each}
		</div>

		<!-- 2. Spacious 2-column build buttons: Raise militia & Palisade -->
		<div class="build-grid" role="group" aria-label="Defence builds">
			<button
				type="button"
				class="build-tile"
				class:ready={!rw && ui.target?.kind !== 'raise'}
				class:blocked={!!rw}
				class:on={ui.target?.kind === 'raise'}
				aria-disabled={rw ? 'true' : undefined}
				aria-label="Raise militia ({militiaOut} of 2 out){rw ? `: ${rw}` : ''}"
				onclick={() => attempt('raise', rw, 'Raise militia', () => ui.raise())}
			>
				<span class="art-box">
					<img class="art-piece" src={paint.piece(art(), 'militia', me)} alt="" />
				</span>
				<span class="build-name">Raise militia</span>
				<CostChips cost={ASH_COSTS.guard} {have} />
				<span class="build-sub num">{militiaOut} / 2 out</span>
			</button>

			<button
				type="button"
				class="build-tile"
				class:ready={!pw}
				class:blocked={!!pw}
				aria-disabled={pw ? 'true' : undefined}
				aria-label="Palisade, {palisadesOut(ctx)} of {PALISADES}{pw ? `: ${pw}` : ''}"
				onclick={() => attempt('palisade', pw, 'Palisade', () => ui.palisade())}
			>
				<span class="art-box">
					<img class="art-piece wide" src={paint.part(art(), 'palisade')} alt="" />
				</span>
				<span class="build-name">Palisade</span>
				<CostChips cost={ASH_COSTS.palisade} {have} />
				<span class="build-sub num">{palisadesOut(ctx)} / {PALISADES} out</span>
			</button>
		</div>

		<!-- 3. Your deployed Guards -->
		<div class="section" data-guards>
			<div class="sec-hdr">
				<span class="flex items-center gap-1">
					<Icon name="shield" size={13} />
					<span>Guards</span>
					<Tip text={GUARDS_TEXT} label="About guards"><Icon name="info" size={13} /></Tip>
				</span>
				<span class="num">{view.players[me].strength} active</span>
			</div>

			{#if guards.length}
				<div class="guards-grid" role="group" aria-label="Your guards">
					{#each guards as { g, c } (c)}
						{@const ready = guardCanAct(c, g)}
						<button
							type="button"
							class="guard-btn"
							class:active={g.active}
							class:available={ready && picked !== c}
							class:on={picked === c}
							aria-pressed={picked === c}
							aria-label="{guardName(g.rank, g.active)} {cornerPlace(pub, c)}"
							onclick={() => (picked = picked === c ? null : c)}
						>
							<span class="guard-fig">
								<img src={paint.piece(art(), guardPiece(g.rank, g.active), me)} alt="" />
							</span>
							<span class="guard-meta">
								<span class="guard-rank">{RANK_NAMES[g.rank]}</span>
								<span class="guard-state">{g.active ? 'Active' : 'Idle'}</span>
							</span>
							{#if ready}<span class="ready-dot" aria-hidden="true"></span>{/if}
						</button>
					{/each}
				</div>
			{:else}
				<p class="empty">No guards out yet.</p>
			{/if}

			{#if sel}
				<div class="guard-panel" role="group" aria-label="{guardName(sel.g.rank, sel.g.active)} actions">
					<div class="guard-panel-hdr">
						<span class="truncate text-xs font-semibold">
							{guardName(sel.g.rank, sel.g.active)} · {cornerPlace(pub, sel.c)}
						</span>
						<button
							type="button"
							class="close-mini"
							aria-label="Done with this guard"
							onclick={() => (picked = null)}
						>
							<Icon name="close" size={14} />
						</button>
					</div>
					<div class="guard-acts">
						{#each ACTS as a (a.id)}
							{@const why = guardWhy(ctx, sel.c, sel.g, a.id)}
							<button
								type="button"
								class="guard-act"
								class:ready={!why && !!a.cost}
								class:available={!why && !a.cost}
								class:blocked={!!why}
								aria-disabled={why ? 'true' : undefined}
								aria-label="{a.label} the {RANK_NAMES[sel.g.rank].toLowerCase()}{why ? `: ${why}` : ''}"
								onclick={() =>
									attempt(`g-${a.id}`, why, a.label, () => {
										ui.guardAct(sel.c, a.id);
										picked = null;
									})}
							>
								<span class="text-xs font-semibold">{a.label}</span>
								{#if a.cost}<CostChips cost={a.cost} {have} dense />{/if}
							</button>
						{/each}
					</div>
				</div>
			{/if}
		</div>

		<!-- 4. Progress cards: compact tiles showing art + name (full card opens on click) -->
		<div class="section" role="group" aria-label="Progress cards">
			<div class="sec-hdr">
				<span>Progress cards</span>
				<span class="num">{held.length} / {HELD_LIMIT}</span>
			</div>
			{#if held.length}
				<div class="prog-grid">
					{#each held as h (h.card)}
						{@const why = cardWhy(ctx, h.card, h.kind)}
						{@const t = h.kind ? PROGRESS_TRACK[h.kind] : 'science'}
						<button
							type="button"
							class="prog-card"
							class:glow={!why}
							class:dim={!!why}
							style:--tone="var(--ash-{t})"
							aria-label="{h.kind ? PROGRESS_NAMES[h.kind] : 'Card'}: open card{why ? ` (${why})` : ''}"
							onclick={() => h.kind && (ui.viewing = { card: h.card, kind: h.kind })}
						>
							<img
								src={paint.card(art(), h.kind ?? `back-${t}`)}
								srcset="{paint.card(art(), h.kind ?? `back-${t}`)} 1x, {paint.card2x(
									art(),
									h.kind ?? `back-${t}`
								)} 2x"
								alt=""
								class="prog-art"
								draggable="false"
							/>
							<span class="prog-name">{h.kind ? PROGRESS_NAMES[h.kind] : '?'}</span>
						</button>
					{/each}
				</div>
			{:else}
				<p class="empty">Improve a track to draw progress cards.</p>
			{/if}
		</div>

		{#if feedback.told}<p class="why" role="status">{feedback.told.text}</p>{/if}
	</div>
</div>

<style>
	.wrap {
		width: 100%;
		min-width: 0;
		container-type: inline-size;
	}
	.city {
		position: relative;
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.4rem;
	}
	/* 1. Tracks */
	.tracks {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.35rem;
		width: 100%;
	}
	.track {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.25rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		border-top: 3px solid var(--c);
		background: var(--surface);
		padding: 0.3rem 0.32rem 0.35rem;
		color: var(--ink);
	}
	.track-head {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.22rem;
	}
	.ticon {
		width: 15px;
		height: 15px;
		flex: none;
		object-fit: contain;
	}
	.tname {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.72rem;
		font-weight: 650;
		text-decoration: underline dotted;
		text-underline-offset: 2px;
	}
	.levels {
		display: flex;
		gap: 0.16rem;
	}
	.lv {
		width: 0.5rem;
		height: 0.5rem;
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
	.go {
		container-type: inline-size;
		display: flex;
		width: 100%;
		min-width: 0;
		min-height: 2.75rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		border-radius: 0.65rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.2rem 0.25rem;
		color: var(--ink);
		transition:
			border-color 0.15s,
			background-color 0.15s,
			box-shadow 0.15s;
	}
	/* 2. Spacious Raise militia & Palisade build tiles */
	.build-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px;
		width: 100%;
	}
	.build-tile {
		container-type: inline-size;
		display: flex;
		width: 100%;
		min-width: 0;
		height: 5.0rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		border-radius: 0.85rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.3rem 0.35rem;
		color: var(--ink);
		box-shadow: 0 1px 0 var(--line);
		transition:
			border-color 0.15s,
			background-color 0.15s,
			box-shadow 0.15s;
	}
	.art-box {
		display: flex;
		width: 100%;
		height: 1.55rem;
		flex: none;
		align-items: center;
		justify-content: center;
	}
	.art-piece {
		display: block;
		max-width: 100%;
		max-height: 100%;
		height: 100%;
		width: auto;
		object-fit: contain;
	}
	.art-piece.wide {
		height: auto;
		width: 1.95rem;
		max-height: 100%;
	}
	.build-name {
		font-size: 0.85rem;
		font-weight: 650;
		line-height: 1.1;
		white-space: nowrap;
	}
	.build-sub {
		font-size: 0.7rem;
		line-height: 1;
		color: var(--ink-soft);
	}
	/* 3. Sections (Guards & Progress cards) */
	.section {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.35rem;
		border-radius: 0.85rem;
		border: 1px solid var(--plate-line, var(--line));
		background: var(--plate-fill, var(--surface));
		padding: 0.45rem 0.5rem;
	}
	.sec-hdr {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.7rem;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--on-plate-soft, var(--ink-soft));
	}
	.empty {
		font-size: 0.75rem;
		color: var(--on-plate-soft, var(--ink-soft));
	}
	.guards-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.3rem;
		width: 100%;
	}
	.guard-btn {
		display: flex;
		min-width: 0;
		min-height: 2.65rem;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.65rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.2rem 0.3rem;
		color: var(--ink);
		text-align: left;
		transition:
			border-color 0.15s,
			background-color 0.15s,
			box-shadow 0.15s;
	}
	.guard-btn.active {
		border-color: var(--ash-politics);
	}
	.guard-fig {
		display: flex;
		width: 1.25rem;
		height: 1.65rem;
		flex: none;
		align-items: center;
		justify-content: center;
	}
	.guard-fig img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		height: 100%;
		width: auto;
		object-fit: contain;
	}
	.guard-meta {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		line-height: 1.1;
	}
	.guard-rank {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.7rem;
		font-weight: 650;
	}
	.guard-state {
		font-size: 0.62rem;
		color: var(--ink-soft);
	}
	.ready-dot {
		width: 0.45rem;
		height: 0.45rem;
		flex: none;
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 0 0 6px var(--accent);
	}
	.guard-panel {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		border-top: 1px solid var(--plate-line, var(--line));
		padding-top: 0.4rem;
	}
	.guard-panel-hdr {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
		color: var(--on-plate, var(--ink));
	}
	.close-mini {
		display: inline-grid;
		width: 1.75rem;
		height: 1.75rem;
		flex: none;
		place-items: center;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		color: var(--ink);
	}
	.guard-acts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.35rem;
		width: 100%;
	}
	.guard-act {
		container-type: inline-size;
		display: flex;
		min-width: 0;
		min-height: 2.9rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.14rem;
		border-radius: 0.75rem;
		border: 1.5px solid var(--line-strong);
		background: var(--surface);
		padding: 0.25rem 0.35rem;
		color: var(--ink);
	}
	/* 4. Progress cards: compact tiles showing art + name (full card opens on click) */
	.prog-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.3rem;
		width: 100%;
	}
	.prog-card {
		position: relative;
		display: flex;
		width: 100%;
		height: 2.75rem;
		align-items: flex-end;
		justify-content: center;
		overflow: hidden;
		padding: 0.2rem 0.35rem;
		border-radius: 0.6rem;
		border: 1.5px solid color-mix(in srgb, var(--tone) 80%, var(--accent));
		background: var(--night, var(--surface));
		cursor: pointer;
		transition:
			transform 0.12s,
			border-color 0.15s;
	}
	.prog-card.glow {
		border-color: var(--accent);
		box-shadow:
			0 0 0 1.5px var(--accent),
			0 0 12px color-mix(in oklab, var(--accent) 45%, transparent);
	}
	.prog-card.dim {
		opacity: 0.58;
	}
	.prog-card:hover {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.prog-art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 25%;
	}
	.prog-name {
		position: relative;
		z-index: 1;
		width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-align: center;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1.15;
		color: var(--on-night, #fff);
		text-shadow:
			0 1px 4px rgb(0 0 0 / 0.95),
			0 0 10px rgb(0 0 0 / 0.9);
	}
	/* Shared button states */
	.ready {
		border: 2px solid var(--accent);
		background: color-mix(in oklab, var(--accent) 20%, var(--surface));
		box-shadow:
			0 0 0 1px color-mix(in oklab, var(--accent) 55%, transparent),
			0 0 14px color-mix(in oklab, var(--accent) 45%, transparent);
	}
	.available {
		border-color: color-mix(in oklab, var(--ink) 45%, var(--line-strong));
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
	}
	.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1.5px var(--accent);
	}
	.blocked {
		border-width: 1px;
		border-color: var(--line);
		background: var(--surface-2);
		box-shadow: none;
		color: var(--ink-soft);
		cursor: help;
	}
	.blocked img {
		opacity: 0.55;
	}
	button:hover:not(.blocked):not(.prog-card) {
		border-color: var(--ink);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.why {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		z-index: 30;
		translate: -50% 0;
		width: max-content;
		max-width: min(18rem, 100%);
		border-radius: 0.6rem;
		background: var(--ink);
		padding: 0.35rem 0.6rem;
		color: var(--bg);
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1.25;
		text-align: center;
		box-shadow: var(--shadow-float);
		pointer-events: none;
	}
</style>
