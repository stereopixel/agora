<!--
	Your cities in Ashfleet, on your mat (wide screens) or in a sheet (phones): the three improvement
	tracks (level, the red numbers that draw a card, the level-3 ability, the metropolises), your guards
	(`Guards.svelte`), palisades, and your progress cards. Every button stays put and says why it's
	off when tapped; each track explains itself (hover or tap its name).
-->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import Guards from './Guards.svelte';
	import { trackText } from '../explain.js';
	import {
		ABILITY,
		ASH_COSTS,
		HELD_LIMIT,
		MAX_LEVEL,
		PALISADES,
		PROGRESS_NAMES,
		PROGRESS_TEXT,
		TRACK_GOOD,
		TRACK_NAMES,
		TRACKS,
		type Progress,
		type Track
	} from '#lib/engine/ashfleet.js';
	import type { Counts, PublicView } from '#lib/engine/emberholm.js';
	import { PROGRESS_TRACK } from './tracks.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from '../paint.js';
	import Resource from '../Resource.svelte';
	import type { AshUi } from './controller.svelte.js';
	import {
		improveCost as improveCostOf,
		improveWhy,
		palisadeWhy as palisadeWhyOf,
		palisadesOut,
		type AshCtx
	} from './reasons.js';

	interface Props {
		ui: AshUi;
		pub: PublicView;
		me: number;
		have: Counts;
		busy: boolean;
		myTurn: boolean;
		name: (seat: number) => string;
		/** Called after a button that needs the board (the sheet closes so the board shows). */
		onboard?: () => void;
	}
	let { ui, pub, me, have, busy, myTurn, name, onboard }: Props = $props();
	const view = $derived(pub.ashfleet!);
	const mine = $derived(view.players[me]);
	const art = useArt('emberholm');
	const held = $derived(ui.mine?.held ?? []);

	const ctx = $derived<AshCtx>({ pub, me, have, busy, myTurn, moves: ui.moves });
	const improveCost = (t: Track) => improveCostOf(ctx, t);
	const canImprove = (t: Track) => improveWhy(ctx, t) === null;
	const whyNotImprove = (t: Track) => improveWhy(ctx, t) ?? '';
	const metropolisOf = (i: number) => {
		const c = view.metropolises[i];
		return c === null ? null : (pub.buildings[c]?.owner ?? null);
	};
	const palisades = $derived(palisadesOut(ctx));
	const palisadeWhy = $derived(palisadeWhyOf(ctx));
	/** A reason on show (a tapped button you can't use): which, and what it says. */
	let told = $state<{ key: string; text: string } | null>(null);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function tell(key: string, text: string) {
		told = { key, text };
		clearTimeout(timer);
		timer = setTimeout(() => (told = null), 3000);
	}
	/** The red-die numbers that draw a card at `level` (A2.2). */
	const draws = (level: number) => (level === 0 ? '—' : level >= 5 ? '1–6' : `1–${level + 1}`);
	const trackOf = (k: Progress | null) => (k ? PROGRESS_TRACK[k] : null);
</script>

<div class="space-y-5">
	<section aria-labelledby="ash-tracks">
		<h4 id="ash-tracks" class="text-sm font-semibold">Improvements</h4>
		<ul class="mt-2 space-y-2">
			{#each TRACKS as t, i (t)}
				{@const level = mine.levels[i]}
				{@const holder = metropolisOf(i)}
				{@const ok = canImprove(t)}
				{@const n = Math.max(0, improveCost(t)[TRACK_GOOD[t]])}
				<li class="track" style="--c: var(--ash-{t})">
					<img class="icon" src={paint.part(art(), `event-${t}`)} alt="" />
					<span class="min-w-0 flex-1">
						<span class="flex items-center gap-2">
							<Tip text={trackText(t, level)}>
								<span class="font-semibold underline decoration-dotted underline-offset-2">
									{TRACK_NAMES[t]}
								</span>
							</Tip>
							<span class="levels" aria-label="level {level} of {MAX_LEVEL}">
								{#each Array(MAX_LEVEL) as _, l (l)}
									<span class="lv" class:on={l < level} class:ab={l === 2} class:top={l >= 3}
									></span>
								{/each}
							</span>
						</span>
						<span class="block text-xs text-ink-soft">
							Draws on red {draws(level)} · Level 3: {ABILITY[t].name}{level >= 3 ? ' ✓' : ''}
						</span>
						{#if holder !== null}
							<span class="mt-0.5 flex items-center gap-1 text-xs text-ink-soft">
								<SeatMark seat={holder} size={10} />{holder === me ? 'Your' : `${name(holder)}'s`} metropolis
							</span>
						{/if}
					</span>
					<button
						class="improve"
						class:blocked={!ok}
						aria-disabled={ok ? undefined : 'true'}
						onclick={() => {
							if (!ok) return tell(t, `${TRACK_NAMES[t]}: ${whyNotImprove(t)}`);
							told = null;
							ui.improve(t);
							if (ui.target) onboard?.();
						}}
					>
						<!-- four or more (levels 4 and 5): one card and its count, so it stays narrow -->
						<span class="flex items-center gap-0.5" aria-hidden="true">
							{#if n > 3}
								<Resource resource={TRACK_GOOD[t]} size="sm" />
								<span class="text-xs font-bold tabular-nums">×{n}</span>
							{:else}
								{#each Array(n) as _, k (k)}
									<Resource resource={TRACK_GOOD[t]} size="sm" />
								{/each}
							{/if}
						</span>
						<span class="text-xs font-semibold">
							{level >= MAX_LEVEL ? 'Complete' : `Level ${level + 1}`}
						</span>
						{#if !ok}<span class="sr-only">: {whyNotImprove(t)}</span>{/if}
					</button>
				</li>
				{#if told?.key === t}<li class="why" role="status">{told.text}</li>{/if}
			{/each}
		</ul>
		{#if view.hoist}<p class="mt-1.5 text-xs text-ink-soft">
				Hoist: your next improvement costs one less.
			</p>{/if}
	</section>

	<Guards {ui} {pub} {me} {have} {busy} {myTurn} {onboard} />

	<section aria-label="Palisades">
		<button
			class="improve palisade"
			class:blocked={!!palisadeWhy}
			aria-disabled={palisadeWhy ? 'true' : undefined}
			onclick={() => {
				if (palisadeWhy) return tell('palisade', `Palisade: ${palisadeWhy}`);
				told = null;
				ui.palisade();
				onboard?.();
			}}
		>
			<span class="font-semibold">Palisade</span>
			<span class="flex gap-0.5" aria-hidden="true">
				{#each ASH_COSTS.palisade as n, r (r)}
					{#each Array(n) as _, k (k)}<Resource resource={r} size="sm" />{/each}
				{/each}
			</span>
			<span class="ml-auto text-xs text-ink-soft">
				{palisades} of {PALISADES} · hand limit +2 each
			</span>
			{#if palisadeWhy}<span class="sr-only">: {palisadeWhy}</span>{/if}
		</button>
		{#if told?.key === 'palisade'}<p class="why mt-1.5" role="status">{told.text}</p>{/if}
	</section>

	<section aria-labelledby="ash-cards">
		<h4 id="ash-cards" class="flex items-center text-sm font-semibold">
			<span class="flex-1">Progress cards</span>
			<span class="text-xs font-normal text-ink-soft tabular-nums">
				{held.length} of {HELD_LIMIT}
			</span>
		</h4>
		{#if held.length}
			<ul class="mt-2 space-y-1.5">
				{#each held as h (h.card)}
					{@const t = trackOf(h.kind)}
					{@const ok = ui.playable(h.card) && !busy}
					<li class="card" style="--c: var(--ash-{t ?? 'science'})">
						<img
							class="thumb"
							src={paint.card(art(), h.kind ?? `back-${t ?? 'science'}`)}
							alt=""
							draggable="false"
						/>
						<span class="min-w-0 flex-1">
							<span class="block text-sm font-semibold">
								{h.kind ? PROGRESS_NAMES[h.kind] : '?'}
							</span>
							<span class="block text-xs leading-snug text-ink-soft">
								{h.kind ? PROGRESS_TEXT[h.kind] : ''}
							</span>
						</span>
						<button
							class="btn-secondary btn-sm h-11"
							class:opacity-60={!ok}
							aria-disabled={ok ? undefined : 'true'}
							onclick={() => {
								if (!ok)
									return tell(
										`card${h.card}`,
										!myTurn ? 'On your turn' : h.kind === 'augury' ? 'Before you roll' : 'Not now'
									);
								told = null;
								if (!h.kind) return;
								ui.play(h.card, h.kind);
								if (ui.target) onboard?.();
							}}
						>
							Play
						</button>
					</li>
					{#if told?.key === `card${h.card}`}<li class="why" role="status">{told.text}</li>{/if}
				{/each}
			</ul>
		{:else}
			<p class="mt-1 text-sm text-ink-soft">
				None yet. Improve a track: when the event die shows its gate and the red die is low enough,
				you draw one.
			</p>
		{/if}
		{#if mine.shown.length}
			<p class="mt-2 text-xs text-ink-soft">
				Shown for points: {mine.shown.map((k) => PROGRESS_NAMES[k]).join(', ')}
			</p>
		{/if}
	</section>
</div>

<style>
	.track,
	.card {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		background: var(--surface);
		padding: 0.45rem 0.55rem;
	}
	.card {
		border-left: 4px solid var(--c);
	}
	/* the track's die face: its symbol on its colour */
	.icon {
		width: 2.2rem;
		height: 2.2rem;
		flex: none;
	}
	.thumb {
		height: 3.2rem;
		aspect-ratio: 2 / 3;
		flex: none;
		border-radius: 0.25rem;
		object-fit: cover;
	}
	.levels {
		display: inline-flex;
		gap: 0.2rem;
	}
	.lv {
		width: 0.6rem;
		height: 0.6rem;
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
	.improve {
		display: flex;
		min-width: 4.5rem;
		min-height: 2.75rem;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.15rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		padding: 0.2rem 0.5rem;
	}
	.improve:not(:disabled):hover {
		border-color: var(--c);
	}
	.improve.blocked {
		border-style: dashed;
		color: var(--ink-soft);
		cursor: help;
	}
	.improve.palisade {
		width: 100%;
		flex-direction: row;
		justify-content: flex-start;
		gap: 0.5rem;
		padding-inline: 0.6rem;
	}
	.why {
		border-radius: 0.5rem;
		background: var(--ink);
		padding: 0.3rem 0.55rem;
		color: var(--bg);
		font-size: 0.78rem;
	}
</style>
