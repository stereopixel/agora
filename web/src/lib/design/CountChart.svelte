<!--
	How often each thing came up, as bars (what the dice rolled), with a line across each at how
	often it was likely to. Used in the results' details.
-->
<script lang="ts">
	interface Props {
		label: string;
		labels: string[];
		values: number[];
		/** How often each was likely to come up. */
		expected?: number[];
	}
	let { label, labels, values, expected }: Props = $props();
	const top = $derived(Math.max(1, ...values, ...(expected ?? [])));
	const pct = (n: number) => `${(n / top) * 100}%`;
</script>

<figure>
	<ol class="bars" aria-label={label}>
		{#each values as v, i (i)}
			<li aria-label="{labels[i]}: {v}{expected ? `, likely ${expected[i].toFixed(1)}` : ''}">
				<span class="num">{v}</span>
				<span class="col" aria-hidden="true">
					<i class="bar" style:height={pct(v)} style:--i={i}></i>
					{#if expected}<i class="likely" style:bottom={pct(expected[i])}></i>{/if}
				</span>
				<b>{labels[i]}</b>
			</li>
		{/each}
	</ol>
	{#if expected}<figcaption>
			<i class="key" aria-hidden="true"></i> how often it was likely
		</figcaption>{/if}
</figure>

<style>
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 0.4rem;
	}
	li {
		display: grid;
		flex: 1;
		justify-items: center;
		gap: 0.2rem;
		font-variant-numeric: tabular-nums;
	}
	.num {
		font-size: 0.85rem;
	}
	b {
		font-size: 0.85rem;
	}
	.col {
		position: relative;
		display: flex;
		width: 100%;
		max-width: 3rem;
		height: 13rem;
		align-items: flex-end;
		border-bottom: 2px solid var(--ink);
	}
	.bar {
		width: 100%;
		border: 2px solid var(--ink);
		border-bottom: 0;
		border-radius: 0.3rem 0.3rem 0 0;
		background: var(--accent);
		transform-origin: bottom;
		animation: grow 0.5s ease-out backwards;
		animation-delay: calc(var(--i) * 40ms);
	}
	.likely,
	.key {
		border-top: 3px dashed var(--ink);
	}
	.likely {
		position: absolute;
		inset-inline: -0.15rem;
	}
	.key {
		display: inline-block;
		width: 1.6rem;
		margin-right: 0.35rem;
		vertical-align: middle;
	}
	figcaption {
		margin-top: 0.5rem;
		color: var(--ink-soft);
		font-size: 0.8rem;
	}
	@keyframes grow {
		from {
			transform: scaleY(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			animation: none;
		}
	}
</style>
