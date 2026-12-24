<!-- One stage of your monument: its strip of the painting, a sketch until it is raised, with what it
     takes and gives written over it. The next one is where a picked card can go. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { CityView } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import { board } from './data.js';
	import Goods from './Goods.svelte';
	import { paint } from './paint.js';
	import Says from './Says.svelte';
	import { costText, effectsText } from './words.js';

	interface Props {
		city: CityView;
		seat: number;
		/** From 0, the lowest. */
		i: number;
		tight?: boolean;
		/** Raise it with the picked card. */
		onraise?: () => void;
		/** Otherwise: the monument, up close. */
		onopen: () => void;
	}
	let { city, seat, i, tight = false, onraise, onopen }: Props = $props();
	const art = useArt('colossi');
	const stages = $derived(board(city));
	const s = $derived(stages[i]);
	const done = $derived(i < city.stages);
	const next = $derived(i === city.stages);
</script>

<button
	class="stage"
	class:done
	class:next
	class:tight
	style:--n={stages.length}
	style:--up={stages.length - 1 - i}
	data-stage="{seat}:{i}"
	data-tut={next ? 'stage' : undefined}
	aria-label="{onraise ? 'Raise stage' : 'Stage'} {i + 1}{done ? ', raised' : ''}: {effectsText(
		s.effects
	)} Costs {costText(s.cost)}."
	onclick={() => (onraise ?? onopen)()}
>
	<span class="strip">
		<img src={paint.sketch(city.monument, art())} alt="" draggable="false" />
		<img
			class="raised"
			src={paint.monument(city.monument, city.side, art())}
			alt=""
			draggable="false"
		/>
	</span>
	<span class="no">
		{tight ? i + 1 : `Stage ${i + 1}`}{#if done}<i>✓</i>{:else if next && !tight}<i>next</i>{/if}
	</span>
	<span class="says">
		{#if !done}<span class="cost"><Goods cost={s.cost} size={tight ? 14 : 19} /></span>{/if}
		<Says effects={s.effects} size={tight ? 15 : 19} brief={tight} />
	</span>
	{#if onraise}<ActMark radius={10} inset={1} />{/if}
</button>

<style>
	.stage {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.25rem;
		border: 2px solid var(--line-strong);
		border-radius: 0.65rem;
		background: var(--co-stone);
		padding: 0.35rem;
		text-align: left;
	}
	.next {
		border-color: var(--c);
	}
	.stage:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.strip {
		position: absolute;
		overflow: hidden;
		inset: 0;
		border-radius: 0.5rem;
	}
	/* the whole painting behind every stage, moved to this one's storey */
	img {
		position: absolute;
		left: 0;
		top: calc(var(--up) * -100%);
		width: 100%;
		height: calc(var(--n) * 100%);
		object-fit: cover;
	}
	.raised {
		clip-path: inset(100% 0 0 0);
		transition: clip-path 0.9s cubic-bezier(0.3, 0.8, 0.4, 1);
	}
	.done .raised {
		/* its own storey, from the ground up */
		clip-path: inset(0);
	}
	.no {
		position: relative;
		display: inline-flex;
		gap: 0.35rem;
		border-radius: 99px;
		background: var(--card-ground);
		padding: 0.15rem 0.6rem;
		color: var(--card-ink);
		font-size: 0.8125rem;
		font-weight: 750;
		line-height: 1.25;
	}
	.no i {
		font-style: normal;
		opacity: 0.8;
	}
	.next .no {
		background: var(--c);
		color: var(--on-c);
	}
	.done .no {
		background: var(--good);
		color: var(--good-soft);
	}
	.says {
		position: relative;
		display: flex;
		width: 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.5rem;
		border-radius: 0.4rem;
		background: color-mix(in srgb, var(--card-ground) 84%, transparent);
		padding: 0.35rem 0.5rem;
		color: var(--card-ink);
		font-size: 0.875rem;
	}
	.cost {
		width: 100%;
		border-bottom: 1px solid color-mix(in srgb, var(--card-ink) 35%, transparent);
		padding-bottom: 0.3rem;
	}
	.tight {
		padding: 0.2rem;
	}
	.tight .no {
		padding: 0 0.4rem;
		font-size: 0.75rem;
	}
	.tight .says {
		gap: 0.1rem 0.3rem;
		padding: 0.15rem 0.25rem;
		font-size: 0.75rem;
	}
	.tight .cost {
		padding-bottom: 0.1rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.raised {
			transition: none;
		}
	}
</style>
