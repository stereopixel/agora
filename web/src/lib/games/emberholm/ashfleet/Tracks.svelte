<!--
	Ashfleet's three city tracks: how far each is, and the cards its next level costs. Improving is
	something you buy. A wide table keeps them in view over the sea, one line each (`list`); a phone
	has them in its Cities tab.
	A track you can improve wears the marching edge. Its name explains what it gives.
-->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import { MAX_LEVEL, TRACKS, TRACK_NAMES } from '#lib/engine/ashfleet.js';
	import { useArt } from '#lib/skins/art.js';
	import { trackText } from '../explain.js';
	import { paint } from '../paint.js';
	import PayCards from '../PayCards.svelte';
	import type { AshUi } from './controller.svelte.js';
	import { improveCost, improveWhy, type AshCtx } from './reasons.js';

	interface Props {
		ui: AshUi;
		ctx: AshCtx;
		name: (seat: number) => string;
		/** One under the other, each on a line. */
		list?: boolean;
	}
	let { ui, ctx, name, list = false }: Props = $props();
	const art = useArt('emberholm');
	const view = $derived(ctx.pub.ashfleet!);
	const mine = $derived(view.players[ctx.me]);
	const feedback = useBlockedFeedback(2600);
	const holderOf = (i: number) => {
		const c = view.metropolises[i];
		return c === null ? null : (ctx.pub.buildings[c]?.owner ?? null);
	};
</script>

<ul class="tracks" class:list aria-label="City improvements">
	{#each TRACKS as t, i (t)}
		{@const level = mine.levels[i]}
		{@const why = improveWhy(ctx, t)}
		{@const holder = holderOf(i)}
		<li>
			<button
				class="track"
				style="--c: var(--ash-{t}); --act: var(--c)"
				title={trackText(t, level)}
				aria-disabled={why ? 'true' : undefined}
				aria-label="{TRACK_NAMES[t]}, level {level} of {MAX_LEVEL}{why
					? `: ${why}`
					: `: improve to level ${level + 1}`}"
				onclick={() => {
					if (why) return feedback.tell(t, why);
					feedback.clear();
					ui.improve(t);
				}}
			>
				{#if !why}<ActMark radius={8} />{/if}
				<span class="head">
					<img src={paint.part(art(), `event-${t}`)} alt="" />
					<b>{TRACK_NAMES[t]}</b>
					{#if holder !== null}
						<span
							class="ml-auto"
							title="{holder === ctx.me ? 'Your' : `${name(holder)}'s`} metropolis"
						>
							<SeatMark seat={holder} size={10} />
						</span>
					{/if}
				</span>
				<span class="next">
					<span class="pips">
						{#each Array(MAX_LEVEL) as _, l (l)}<i class:on={l < level}></i>{/each}
					</span>
					{#if level < MAX_LEVEL}
						<PayCards cost={improveCost(ctx, t)} have={ctx.have} counted />
					{:else}
						<b class="max">Max</b>
					{/if}
				</span>
				{#if feedback.told?.id === t}<span class="told" role="status">
						{feedback.told.text}
					</span>{/if}
			</button>
		</li>
	{/each}
</ul>

<style>
	.tracks {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.35rem;
	}
	.list {
		grid-template-columns: minmax(0, 1fr);
		gap: 0.3rem;
	}
	.list .track {
		grid-template-columns: 5.1rem minmax(0, 1fr);
		align-items: center;
		border-top-width: 1px;
		border-left: 3px solid var(--c);
	}
	.track {
		--pay-w: 1.75rem;
		--pay-h: 1.75rem;
		position: relative;
		display: grid;
		width: 100%;
		min-height: 2.75rem;
		gap: 0.25rem;
		border: 1px solid var(--line);
		border-top: 3px solid var(--c);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.25rem 0.35rem;
		text-align: left;
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.75rem;
	}
	.head img {
		width: 1.1rem;
	}
	.next {
		display: flex;
		min-height: 1.75rem;
		align-items: center;
		gap: 0.3rem;
	}
	.pips {
		display: flex;
		flex: 1;
		gap: 0.15rem;
	}
	.pips i {
		height: 0.4rem;
		flex: 1;
		border: 1px solid var(--line-strong);
		border-radius: 2px;
	}
	.pips .on {
		border-color: var(--c);
		background: var(--c);
	}
	.max {
		font-size: 0.75rem;
	}
	.told {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: inherit;
		background: var(--ink);
		padding: 0 0.3rem;
		color: var(--surface);
		font-size: 0.72rem;
		font-weight: 600;
		line-height: 1.15;
		text-align: center;
	}
</style>
