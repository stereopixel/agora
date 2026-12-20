<!--
	Universal, overflow-safe cost & requirement chips for Agora's tabletop games.
	Renders painted images, icons, or text chips; auto-groups identical tokens (`2× [img]`) when
	`dense` is set or the total count exceeds `groupAt` (default 3) so costs like Emberholm's City
	(2 Grain + 3 Ore) never clip inside an ActionTile. Tokens you lack render faded with a dashed
	ring so you immediately see what you are short of, even on blocked buttons.
-->
<script lang="ts" module>
	export { costSummary, shouldGroupCosts, type CostToken } from './cost-chips.js';
</script>

<script lang="ts">
	import Icon from './Icon.svelte';
	import { costSummary, shouldGroupCosts, type CostToken } from './cost-chips.js';

	interface Props {
		tokens: readonly CostToken[];
		/** Force compact grouped mode (e.g. horizontal bottom bar). */
		dense?: boolean;
		/** Auto-group when total token count exceeds this threshold. */
		groupAt?: number;
		/** Optional accessible label override. */
		label?: string;
		class?: string;
	}

	let { tokens, dense = false, groupAt = 3, label, class: klass = '' }: Props = $props();
	const active = $derived(tokens.filter((t) => t.need > 0));
	const grouped = $derived(shouldGroupCosts(active, dense, groupAt));
	const ariaLabel = $derived(label ?? (active.length ? `costs ${costSummary(active)}` : undefined));

	function isLacking(t: CostToken, index?: number): boolean {
		if (t.lacking !== undefined) return t.lacking;
		if (t.have === undefined) return false;
		return index === undefined ? t.have < t.need : index >= t.have;
	}
</script>

{#snippet chip(t: CostToken, lacking: boolean)}
	<span
		class="chip"
		class:plain={t.shape === 'plain'}
		class:lacking
		class:has-tone={!!t.tone}
		style:--c={t.tone ?? 'var(--line-strong)'}
	>
		{#if t.img}
			<img src={t.img} alt="" draggable="false" />
		{:else if t.icon}
			<Icon name={t.icon} size={12} />
		{:else}
			<span class="txt">{t.label.slice(0, 2)}</span>
		{/if}
	</span>
{/snippet}

{#if active.length}
	<span class="cost-row {klass}" class:dense class:grouped aria-label={ariaLabel}>
		{#each active as t (t.id)}
			{#if grouped}
				{@const lacking = isLacking(t)}
				<span class="group" class:lacking>
					{#if t.need > 1}<span class="qty num">{t.need}×</span>{/if}
					{@render chip(t, lacking)}
				</span>
			{:else}
				{#each { length: t.need } as _, k (k)}
					{@render chip(t, isLacking(t, k))}
				{/each}
			{/if}
		{/each}
	</span>
{/if}

<style>
	.cost-row {
		display: inline-flex;
		max-width: 100%;
		flex-wrap: nowrap;
		align-items: center;
		justify-content: center;
		gap: clamp(2px, 1.8cqw, 4px);
	}
	.cost-row.grouped {
		gap: clamp(3px, 2.5cqw, 6px);
	}
	.group {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		line-height: 1;
	}
	.qty {
		font-size: clamp(0.64rem, 7cqw, 0.75rem);
		font-weight: 750;
		letter-spacing: -0.02em;
	}
	.chip {
		display: inline-grid;
		place-items: center;
		width: clamp(0.72rem, 12cqw, 1.05rem);
		height: clamp(0.72rem, 12cqw, 1.05rem);
		flex: none;
		overflow: hidden;
		border-radius: 50%;
		background: var(--surface-2);
		box-shadow: 0 0 0 1.5px var(--c);
	}
	.dense .chip {
		width: clamp(0.72rem, 12cqw, 0.9rem);
		height: clamp(0.72rem, 12cqw, 0.9rem);
	}
	.chip img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	/* Uncropped painted icon (Timber, Thaler, Beer, Credits): matches the board icon 1:1 */
	.chip.plain {
		width: clamp(0.9rem, 13cqw, 1.1rem);
		height: clamp(0.9rem, 13cqw, 1.1rem);
		overflow: visible;
		border-radius: 0;
		background: transparent;
		box-shadow: none;
	}
	.dense .chip.plain {
		width: 0.9rem;
		height: 0.9rem;
	}
	.chip.plain img {
		object-fit: contain;
	}
	.txt {
		font-size: 0.55rem;
		font-weight: 800;
		text-transform: uppercase;
	}
	/* a unit you don't have yet: faded, its ring dashed */
	.chip.lacking {
		box-shadow: none;
		outline: 1.5px dashed var(--c);
		outline-offset: -1px;
	}
	.chip.plain.lacking {
		outline: none;
	}
	.chip.lacking img,
	.chip.lacking :global(svg) {
		opacity: 0.4;
		filter: grayscale(0.8);
	}
</style>
