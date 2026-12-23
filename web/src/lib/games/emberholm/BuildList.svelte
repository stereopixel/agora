<!--
	What you can build: a row each with its painted piece, how many are left, and every card you
	pay for it (`PayCards`). A row you can afford lights up, and pressing it marks its
	places on the island (marching dashes say so, here and not on the island); one you can't says what's missing. `compact`: Ashfleet's longer list in two
	columns, where the greyed cards say it and a tap spells it out.
-->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { ActionItem } from '#lib/design/action.js';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import { GOOD_NAMES, total, type Counts } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { buildPic } from './panel.js';
	import PayCards from './PayCards.svelte';
	import { missingOf } from './table.logic.js';

	interface Props {
		items: ActionItem[];
		/** How many of each are left to build, by action id. */
		left: Partial<Record<string, number>>;
		have: Counts;
		seat: number;
		compact?: boolean;
	}
	let { items, left, have, seat, compact = false }: Props = $props();
	const art = useArt('emberholm');
	const feedback = useBlockedFeedback(2600);
	/** What's missing, as short as it reads: "Need 2 grain, 1 ore". */
	function whyOf(a: ActionItem): string {
		if (!a.why?.startsWith('Need') || !a.cost) return a.why ?? 'Ready';
		const missing = missingOf(a.cost as Counts, have);
		if (!total(missing)) return a.why;
		const list = missing.flatMap((n, r) => (n ? [`${n} ${GOOD_NAMES[r].toLowerCase()}`] : []));
		return `Need ${list.join(', ')}`;
	}
	function tap(a: ActionItem) {
		if (a.why) return feedback.tell(a.id, whyOf(a));
		feedback.clear();
		a.onclick();
	}
</script>

<ul class="rows" class:compact aria-label="What you can build">
	{#each items as a (a.id)}
		{@const pic = buildPic(art(), a.id, seat)}
		<li>
			<button
				class="row"
				class:on={a.on}
				class:ready={!a.why}
				data-tut="act:{a.id}"
				aria-pressed={a.on}
				aria-disabled={a.why ? 'true' : undefined}
				onclick={() => tap(a)}
			>
				{#if !a.why && !a.on}<ActMark radius={8} />{/if}
				{#if pic}<img class:card={a.id === 'card'} src={pic} alt="" />{/if}
				<span class="words">
					<span class="name">
						{a.label}
						{#if left[a.id] !== undefined}<small class="num">×{left[a.id]}</small>{/if}
					</span>
					{#if !compact}
						<small class="need" class:ready={!a.why}>
							{a.on ? 'Tap a marked spot' : whyOf(a)}
						</small>
					{/if}
				</span>
				{#if a.cost}
					<PayCards cost={a.cost as Counts} {have} />
				{:else if a.note}
					<small>{a.note}</small>
				{/if}
				{#if compact && feedback.told?.id === a.id}
					<span class="told" role="status">{feedback.told.text}</span>
				{/if}
			</button>
		</li>
	{/each}
</ul>

<style>
	.rows {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.35rem;
		container-type: inline-size;
	}
	.row {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 3.1rem;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.25rem 0.4rem 0.25rem 0.5rem;
		text-align: left;
	}
	/* what you can afford stands up from the list: this, not the island, says what you could do */
	.row.ready {
		border-color: transparent;
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
	}
	.row:hover:not([aria-disabled], .on) {
		background: var(--surface);
	}
	.row.on {
		border-color: var(--ink);
		background: var(--accent);
		color: var(--accent-ink, var(--surface));
		box-shadow: none;
	}
	.row.on small {
		color: inherit;
	}
	img {
		width: 1.9rem;
		height: 1.9rem;
		flex: none;
		object-fit: contain;
	}
	img.card {
		width: 1.35rem;
	}
	.words {
		display: grid;
		min-width: 0;
		flex: 1;
	}
	.name {
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.15;
	}
	small {
		color: var(--ink-soft);
		font-size: 0.7rem;
		font-weight: 500;
	}
	.need {
		font-size: 0.72rem;
		line-height: 1.15;
	}
	.need.ready {
		color: var(--good);
		font-weight: 700;
	}
	/* a narrow side (a tablet on its side): smaller pictures, so the whole cost still shows */
	@container (max-width: 15.5rem) {
		.row {
			--pay-w: 1.2rem;
			--pay-h: 1.55rem;
			gap: 0.35rem;
			padding-inline: 0.35rem 0.3rem;
		}
		.row > img {
			width: 1.4rem;
			height: 1.4rem;
		}
	}
	.compact {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	/* a city's five cards always fit in half the list */
	.compact .row {
		--pay-w: clamp(0.95rem, calc((50cqw - 1.05rem) / 5 - 0.22rem), 1.75rem);
		--pay-h: min(1.75rem, calc(var(--pay-w) * 1.3));
		display: grid;
		height: 100%;
		grid-template-columns: auto 1fr;
		align-content: center;
		gap: 0.2rem 0.35rem;
		padding: 0.2rem 0.3rem 0.3rem 0.4rem;
	}
	.compact .row > :global(.pays),
	.compact .row > small {
		grid-column: 1 / -1;
	}
	.compact img {
		width: 1.2rem;
		height: 1.2rem;
	}
	.compact .name {
		font-size: 0.8rem;
	}
	/* over the row it is about, so saying why moves nothing */
	.told {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: inherit;
		background: var(--ink);
		padding: 0 0.4rem;
		color: var(--surface);
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.15;
		text-align: center;
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.row {
			min-height: 2.75rem;
			padding-block: 0.15rem;
		}
		.rows.compact {
			gap: 0.25rem;
		}
		.compact .row {
			padding-block: 0.1rem 0.2rem;
		}
		.rows:not(.compact) .row {
			--pay-w: 1.2rem;
			--pay-h: 1.55rem;
			gap: 0.4rem;
		}
		.rows:not(.compact) img {
			max-width: 1.5rem;
		}
	}
</style>
