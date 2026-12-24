<!--
	The end of the game (`closing.ts`): one kind of points at a time, a row for every city. What earned
	them shows in every row, then all the points land and join the totals. Last, the rows sort
	themselves under the winner's name, each with what every kind came to.
-->
<script lang="ts">
	import { flip } from 'svelte/animate';
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/colossi.js';
	import { prefersReducedMotion } from 'svelte/motion';
	import { columnTitle, EACH, READ, winText, type CountScene } from './closing.js';
	import Mark from './Mark.svelte';
	import Source from './Source.svelte';
	import { signed } from './story.js';
	import type { CoSymbol } from './symbols.js';

	interface Props {
		scene: CountScene;
		pub: PublicView;
		me: number;
		who: (seat: number) => string;
	}
	let { scene, pub, me, who }: Props = $props();
	const MARKS: readonly CoSymbol[] = [
		'victory',
		'coin',
		'stage',
		'civic',
		'learning',
		'trade',
		'guild'
	];
	const top = $derived(scene.column === null ? scene.winners[0] : null);
	/** Too many side by side for their names. */
	const many = $derived(scene.column !== null && scene.lines.some((l) => l.length > 6));
	const points = (n: number) => (n ? signed(n) : '0');
</script>

{#key scene.column}
	<section class="count" aria-label="The final count" data-count {@attach paced}>
		<div class="sheet" class:many style:--rows={scene.order.length}>
			<header
				style:--head={top === null ? undefined : seatVar(top, 'tag')}
				style:--head-ink={top === null ? undefined : seatVar(top, 'on')}
			>
				{#if scene.column === null}<b>{winText(scene.winners, { me, who })}</b>
				{:else}<Mark of={MARKS[scene.column]} size={30} label="" /><b>
						{columnTitle(scene.column)}
					</b>{/if}
				<span>Total</span>
			</header>
			<ol>
				{#each scene.order as s (s)}
					<li
						style:--seat={seatVar(s)}
						animate:flip={{ duration: prefersReducedMotion.current ? 0 : 700 }}
						data-count-seat={s}
					>
						<b class="who">{who(s)}</b>
						{#if scene.column === null}
							<span class="earned kinds">
								{#each scene.cells[s] as n, c (c)}
									{#if scene.cells.some((r) => r[c])}<span class="kind" class:none={!n}>
											<Mark
												of={MARKS[c]}
												size={22}
												n={n < 0 ? signed(n) : n}
												label={columnTitle(c)}
											/>
										</span>{/if}
								{/each}
							</span>
						{:else}
							<span class="earned">
								{#each scene.lines[s] as line, i (i)}
									<span class="one" style:--d="{READ + i * EACH}ms">
										<Source {line} city={pub.cities[s]} {who} />
									</span>
								{/each}
							</span>
							<span class="slot">
								{#if scene.counted && scene.lines[s].length}<b
										class="points"
										class:bad={scene.points[s] < 0}
										class:nil={!scene.points[s]}
									>
										{points(scene.points[s])}
									</b>{/if}
							</span>
						{/if}
						<b class="total">{scene.totals[s] < 0 ? signed(scene.totals[s]) : scene.totals[s]}</b>
					</li>
				{/each}
			</ol>
		</div>
	</section>
{/key}

<style>
	.count {
		display: grid;
		height: 100%;
		min-height: 0;
		grid-template-rows: minmax(0, 1fr);
		align-items: center;
		container: count / inline-size;
	}
	.sheet {
		display: grid;
		overflow: hidden;
		max-height: 100%;
		min-height: 0;
		height: calc(3.1rem + var(--rows) * 6.4rem);
		grid-template-rows: 3.1rem minmax(0, 1fr);
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.85rem;
		background: var(--surface);
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-bottom: var(--ui-w) solid var(--ui-panel-line);
		background: var(--head, var(--surface-2));
		padding-inline: 1rem;
		color: var(--head-ink, var(--ink));
		font: 750 1.4rem/1.1 var(--font-brand);
	}
	header > span:last-child {
		margin-left: auto;
		font-size: 1rem;
	}
	ol {
		display: grid;
		min-height: 0;
		grid-auto-rows: minmax(0, 1fr);
	}
	li {
		display: grid;
		min-height: 0;
		grid-template-columns: 9rem minmax(0, 1fr) 4rem 3.6rem;
		align-items: center;
		gap: 0.6rem;
		border-left: 0.5rem solid var(--seat);
		padding-right: 1rem;
		padding-left: 0.7rem;
		background: var(--surface);
	}
	li + li {
		box-shadow: 0 -1px var(--line);
	}
	.who {
		overflow: hidden;
		font: 750 1.1rem/1.2 var(--font-brand);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.earned {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.6rem;
	}
	.one {
		min-width: 0;
		flex: 0 1 9rem;
		animation: up 240ms ease-out var(--d) backwards;
	}
	.many .one {
		flex-basis: 6.2rem;
	}
	.sheet:not(.many) .one:has(:global(.signs)) {
		min-width: 9rem;
		flex: 0 0 auto;
	}
	.slot {
		justify-self: end;
	}
	.points {
		display: block;
		border-radius: 0.5rem;
		background: var(--good);
		padding: 0.1rem 0.6rem;
		color: var(--good-soft);
		font: 800 1.25rem/1.3 var(--font-brand);
		animation: land 320ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points.bad {
		background: var(--danger);
		color: var(--danger-ink);
	}
	.points.nil {
		background: var(--surface-2);
		color: var(--ink);
	}
	.total {
		font: 800 1.7rem/1 var(--font-brand);
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	.kinds {
		grid-column: 2 / 4;
		gap: 0.4rem;
	}
	.kind {
		flex: 0 1 6.5rem;
		font: 750 1.15rem/1 var(--font-brand);
	}
	.kind.none {
		opacity: 0.45;
	}
	@container count (max-width: 1100px) {
		li {
			grid-template-columns: 7rem minmax(0, 1fr) 3.6rem 3.2rem;
		}
		.one,
		.many .one {
			flex-basis: 6rem;
		}
	}
	/* a phone: the name and the numbers over what earned them */
	@container count (max-width: 640px) {
		li {
			grid-template-columns: minmax(0, 1fr) auto 2.8rem;
			grid-template-rows: 1.7rem minmax(0, 1fr);
			gap: 0 0.4rem;
			padding: 0.15rem 0.6rem 0.15rem 0.5rem;
		}
		.earned {
			grid-column: 1 / -1;
			grid-row: 2;
			gap: 0.35rem;
		}
		.slot {
			grid-column: 2;
			grid-row: 1;
		}
		.total {
			grid-column: 3;
			grid-row: 1;
			font-size: 1.35rem;
		}
		.points {
			padding-inline: 0.45rem;
			font-size: 1rem;
		}
		.one,
		.many .one {
			flex: 0 1 auto;
			min-width: 1.6rem;
		}
		.sheet:not(.many) .one:has(:global(.signs)) {
			min-width: 0;
		}
		.kind {
			flex: 1 1 0;
			font-size: 0.95rem;
		}
	}
	@media (max-height: 540px) {
		.sheet {
			grid-template-rows: 1.9rem minmax(0, 1fr);
		}
		header {
			font-size: 1.05rem;
		}
		header :global(img) {
			width: 1.4rem;
			height: 1.4rem;
		}
		.sheet:not(.many) .one:has(:global(.signs)) {
			min-width: 0;
		}
		.total {
			font-size: 1.2rem;
		}
		.points {
			font-size: 1rem;
		}
	}
	@keyframes up {
		from {
			opacity: 0;
			transform: translateY(0.5rem);
		}
	}
	@keyframes land {
		from {
			transform: scale(1.3);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.one,
		.points {
			animation: none;
		}
	}
</style>
