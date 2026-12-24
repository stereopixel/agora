<!-- A bird of a big hand, as one row of a list: its painting, its name, what it still needs (or
     costs, once you can pay), and all it does. A row too low for its words shows them all when it is pointed at or picked. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import Cost from './Cost.svelte';
	import { bird } from './data.js';
	import Lacks from './Lacks.svelte';
	import type { Need } from './needs.js';
	import { paint } from './paint.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { hue, type Sign as SignId } from './symbols.js';
	import { NEST_NAME, power } from './text.js';

	interface Props {
		id: number;
		need?: Need;
		lit: boolean;
		on: boolean;
		onclick: () => void;
	}
	let { id, need, lit, on, onclick }: Props = $props();
	const art = useArt('hedgerow');
	const b = $derived(bird(id));
	const does = $derived(power(b));
	const lacks = $derived(need && need.type !== 'ready' ? need : null);
</script>

<button
	type="button"
	class="row"
	class:on
	aria-pressed={lit ? on : undefined}
	aria-label="{b.name}, {b.points} points"
	data-bird={id}
	style:--picture={cssUrl(paint.bird(id, art()))}
	style:--tone={hue(b.homes[0])}
	{onclick}
>
	<span class="pic"><b class="num">{b.points}<Sign of="point" /></b></span>
	<span class="words">
		<span class="top">
			<span class="name">
				<span class="homes">
					{#each b.homes as h (h)}<Sign of={h} named />{/each}
				</span>{b.name}
			</span>
			{#if lacks}<Lacks need={lacks} />{:else}<Cost of={b} />{/if}
		</span>
		<span class="says">
			{#if does}<b class="when {b.power.type}">{does.when}</b> <Says says={does.says} />{/if}
			<span class="more num">
				{#if lacks}<span title="Cost"><Cost of={b} /></span>{/if}
				{#if b.nest !== 'none'}<span title="{NEST_NAME[b.nest]}, room for {b.room}">
						<Sign of={`nest-${b.nest}` as SignId} />{b.room}<Sign of="egg" />
					</span>{/if}
				<span title="Wingspan">{b.span} cm</span>
			</span>
		</span>
	</span>
	{#if lit}<ActMark radius={8} inset={1} long still={on} />{/if}
</button>

<style>
	.row {
		position: relative;
		display: grid;
		width: 100%;
		height: 100%;
		grid-template-columns: 2.6rem minmax(0, 1fr);
		overflow: hidden;
		border: 2px solid var(--hg-ink);
		border-radius: 0.55rem;
		background: var(--hg-paper);
		color: var(--hg-ink);
		text-align: left;
	}
	.row:is(:hover, :focus-visible, .on) {
		height: auto;
		min-height: 100%;
	}
	.on {
		background: var(--hg-now);
	}
	.pic {
		display: grid;
		align-items: end;
		background: var(--picture) 50% 22% / cover;
	}
	.pic b {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		background: color-mix(in srgb, var(--hg-paper) 85%, transparent);
		font-size: 0.8125rem;
		line-height: 1.25;
	}
	.words {
		min-width: 0;
		border-left: 4px solid var(--tone);
		padding: 0.1rem 0.4rem 0.2rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.3rem;
	}
	.name {
		overflow: hidden;
		font: 800 0.875rem/1.3 var(--font-brand);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.row:is(:hover, :focus-visible, .on) .name {
		white-space: normal;
	}
	/* whole lines only, as many as the row has room for */
	.homes {
		margin-right: 0.25rem;
	}
	.says {
		display: block;
		max-height: round(down, calc(100cqh - 1.5rem), 1lh);
		overflow: hidden;
		font-size: 0.8125rem;
		line-height: 1.3;
	}
	.row:is(:hover, :focus-visible, .on) .says {
		max-height: none;
	}
	.top :global(.lacks) {
		flex: none;
		border-width: 1px;
		padding: 0 0.35rem;
		line-height: 1.25;
	}
	/* a narrow side: the stripe's colour says the habitat until the row is opened */
	@container (max-width: 17rem) {
		.row {
			grid-template-columns: 1.9rem minmax(0, 1fr);
		}
		.row:not(:hover, :focus-visible, .on) .homes {
			display: none;
		}
		.words {
			padding-inline: 0.3rem;
		}
		.name {
			font-size: 0.8125rem;
		}
	}
	/* pictures don't make a line taller */
	.says :global(.sign) {
		margin-block: -0.3em;
	}
	.when {
		border-radius: 0.25rem;
		background: var(--hg-calls);
		padding: 0 0.28em;
		color: var(--hg-paper);
	}
	.when.arrives {
		background: var(--hg-arrives);
	}
	.when.watches {
		background: var(--hg-watches);
	}
	.more {
		font-weight: 700;
		white-space: nowrap;
	}
	.more span + span::before {
		content: '· ';
	}
</style>
