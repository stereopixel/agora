<!--
	A ship part (M16 Option A — Dark Hull Plaque): brushed dark hull plate with maker-tinted
	metallic border, large centered manufacturer crest, floating Credits medallion, centered bold
	title and readable ability text, and pill badges for cards added to the deck. `id` null is an
	empty socket or Armory slot.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import Glyph from './Glyph.svelte';
	import { KIND_NAME, MAKER_COLOR, MAKER_NAME, shipPartDef, reqOfKind } from './data.js';
	import { makerObjectives, shipPartHelp } from './explain.js';
	import { paint } from './paint.js';

	interface Props {
		id: number | null;
		selected?: boolean;
		active?: boolean;
		/** Short: crest, name and cost only (narrow mat sockets). */
		compact?: boolean;
		empty?: string;
		/** On the dark table (the Armory), not on a mat. */
		onTable?: boolean;
		onclick?: () => void;
		/** The click only opens it to read: not a choice, so not pressed or unpressed. */
		reads?: boolean;
		/** All of the text, at its own height. */
		full?: boolean;
	}
	let {
		id,
		selected = false,
		active = false,
		compact = false,
		empty = 'Empty',
		onTable = false,
		onclick,
		reads = false,
		full = false
	}: Props = $props();
	const m = $derived(id === null ? null : shipPartDef(id));
	const groupedAdds = $derived.by(() => {
		if (!m) return [];
		const counts = new Map<(typeof m.adds)[number], number>();
		for (const k of m.adds) counts.set(k, (counts.get(k) ?? 0) + 1);
		return [...counts.entries()].map(([k, n]) => ({ k, n }));
	});
	const label = $derived(
		m
			? `${m.name}, ${MAKER_NAME[m.maker]}, costs ${m.cost}: ${m.text}${m.adds.length ? ` Adds ${m.adds.map((k) => KIND_NAME[k]).join(', ')}.` : ''}`
			: empty
	);
</script>

{#if !m}
	<div
		class="slot flex items-center justify-center rounded-xl text-xs"
		class:compact
		class:onTable
		aria-label={empty}
	>
		{empty}
	</div>
{:else if compact}
	<svelte:element
		this={onclick ? 'button' : 'div'}
		type={onclick ? 'button' : undefined}
		role={onclick ? undefined : 'group'}
		class="shipPart compact flex w-full items-center gap-2 overflow-hidden rounded-lg px-2 py-1 text-left"
		class:selected
		class:active
		style:--tone={MAKER_COLOR[m.maker]}
		aria-label={label}
		aria-pressed={onclick && !reads ? selected : undefined}
		{@attach tooltip(shipPartHelp(id!))}
		{onclick}
	>
		<img src={paint.maker(m.maker)} alt="" class="size-6 shrink-0 object-contain" />
		<span class="min-w-0 flex-1 truncate text-xs font-bold">{m.name}</span>
		<span class="cost-inline flex shrink-0 items-center gap-0.5 text-xs num">
			<img src={paint.credits()} alt="" class="size-3.5 object-contain" />{m.cost}
		</span>
	</svelte:element>
{:else}
	<svelte:element
		this={onclick ? 'button' : 'div'}
		type={onclick ? 'button' : undefined}
		role={onclick ? undefined : 'group'}
		class="shipPart relative flex w-full flex-col items-center overflow-hidden rounded-xl text-center"
		class:full
		class:onTable
		class:selected
		class:active
		style:--tone={MAKER_COLOR[m.maker]}
		aria-label={label}
		aria-pressed={onclick && !reads ? selected : undefined}
		{@attach tooltip(full ? null : shipPartHelp(id!))}
		{onclick}
	>
		<span class="cost num">
			<img src={paint.credits()} alt="" class="cost-coin" />{m.cost}
		</span>
		<img src={paint.maker(m.maker)} alt="" class="crest" />
		<span class="name">{m.name}</span>
		<span class="maker">{MAKER_NAME[m.maker]}</span>
		<span class="text">{m.text}</span>
		{#if groupedAdds.length}
			<span class="adds">
				{#each groupedAdds as { k, n } (k)}
					<span class="add" style:--add="var(--dw-{reqOfKind(k) ?? 'miss'})">
						<Glyph name={reqOfKind(k) ?? 'miss'} size={11} />{#if n > 1}<span class="num">
								{n}×
							</span>{/if}{KIND_NAME[k]}
					</span>
				{/each}
			</span>
		{/if}
		{#if full}
			{@const objs = makerObjectives(m.maker)}
			{#if objs.length}
				<span class="maker-objs">{objs.join(' · ')}</span>
			{/if}
		{/if}
	</svelte:element>
{/if}

<style>
	.shipPart,
	.slot {
		min-height: 7.5rem;
	}
	.shipPart.onTable,
	.slot.onTable {
		min-height: 0;
		aspect-ratio: 3 / 4;
	}
	.shipPart.onTable {
		container-type: inline-size;
		padding: clamp(0.24rem, 4cqw, 0.95rem) clamp(0.22rem, 3.6cqw, 0.85rem)
			clamp(0.22rem, 3.5cqw, 0.8rem);
	}
	.shipPart.onTable .crest {
		width: clamp(1.15rem, 22cqw, 4.2rem);
		height: clamp(1.15rem, 22cqw, 4.2rem);
		margin-bottom: clamp(0.06rem, 1.8cqw, 0.45rem);
	}
	.shipPart.onTable .name {
		font-size: clamp(0.62rem, 10cqw, 1.45rem);
	}
	.shipPart.onTable .maker {
		display: none;
	}
	.shipPart.onTable .text {
		margin-top: clamp(0.12rem, 2cqw, 0.5rem);
		font-size: clamp(0.48rem, 7cqw, 1.1rem);
		line-height: 1.16;
		flex-shrink: 0;
	}
	.shipPart.onTable .cost {
		top: clamp(0.2rem, 3cqw, 0.65rem);
		right: clamp(0.2rem, 3cqw, 0.65rem);
		padding: clamp(0.04rem, 0.8cqw, 0.2rem) clamp(0.22rem, 3.2cqw, 0.65rem);
		font-size: clamp(0.6rem, 8.8cqw, 1.25rem);
	}
	.shipPart.onTable .cost-coin {
		width: clamp(0.64rem, 8cqw, 1.25rem);
		height: clamp(0.64rem, 8cqw, 1.25rem);
	}
	.shipPart.onTable .adds {
		gap: clamp(0.1rem, 1.4cqw, 0.4rem);
		padding-top: clamp(0.12rem, 1.8cqw, 0.45rem);
	}
	.shipPart.onTable .add {
		padding: clamp(0.02rem, 0.7cqw, 0.16rem) clamp(0.2rem, 3cqw, 0.68rem);
		font-size: clamp(0.48rem, 6.8cqw, 1rem);
	}
	.shipPart.onTable .add :global(svg) {
		width: clamp(9px, 6.8cqw, 18px);
		height: clamp(9px, 6.8cqw, 18px);
	}
	.shipPart {
		background: linear-gradient(180deg, var(--dw-panel) 0%, var(--dw-space) 100%);
		color: var(--dw-band-ink);
		border: 1.5px solid color-mix(in srgb, var(--tone) 68%, rgb(255 255 255 / 0.18));
		box-shadow:
			var(--shadow-card, 0 6px 14px rgb(0 0 0 / 0.45)),
			inset 0 1px 0 rgb(255 255 255 / 0.1);
		padding: 0.55rem 0.5rem 0.45rem;
		outline: 2px solid transparent;
		outline-offset: 2px;
	}
	.shipPart.compact,
	.slot.compact {
		min-height: 2.25rem;
		padding: 0.25rem 0.5rem;
	}
	.shipPart.active {
		cursor: pointer;
	}
	.shipPart.active:hover {
		outline-color: color-mix(in srgb, var(--accent) 65%, transparent);
	}
	.shipPart.selected {
		outline-color: var(--dw-prestige);
	}
	.cost {
		position: absolute;
		top: 0.35rem;
		right: 0.35rem;
		display: inline-flex;
		align-items: center;
		gap: 0.18rem;
		padding: 0.08rem 0.4rem;
		border-radius: 999px;
		background: rgb(9 14 24 / 0.88);
		border: 1.5px solid var(--dw-prestige);
		font-size: 0.78rem;
		font-weight: 800;
		color: var(--dw-band-ink);
		line-height: 1.25;
	}
	.cost-coin {
		width: 0.8rem;
		height: 0.8rem;
		object-fit: contain;
	}
	.cost-inline {
		color: var(--dw-prestige);
		font-weight: 800;
	}
	.crest {
		width: 2.35rem;
		height: 2.35rem;
		object-fit: contain;
		flex-shrink: 0;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0 2px 5px rgb(0 0 0 / 0.55));
	}
	.shipPart.full .crest {
		width: 2.75rem;
		height: 2.75rem;
	}
	.name {
		flex-shrink: 0;
		max-width: 100%;
		font-size: 0.86rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--dw-band-ink);
		text-wrap: balance;
	}
	.maker {
		flex-shrink: 0;
		margin-top: 0.08rem;
		font-size: 0.58rem;
		font-weight: 700;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: color-mix(in srgb, var(--tone) 62%, var(--dw-band-ink));
	}
	.text {
		margin-top: 0.22rem;
		min-height: 0;
		font-size: 0.72rem;
		line-height: 1.22;
		color: rgb(238 242 248 / 0.92);
	}
	.shipPart.full .text {
		font-size: 0.8rem;
	}
	.adds {
		flex-shrink: 0;
		margin-top: auto;
		padding-top: 0.22rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.18rem;
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 0.16rem;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		font-size: 0.66rem;
		font-weight: 700;
		background: rgb(255 255 255 / 0.08);
		border: 1px solid color-mix(in srgb, var(--add) 70%, transparent);
		color: var(--dw-band-ink);
		white-space: nowrap;
	}
	.add :global(svg) {
		color: color-mix(in srgb, var(--add) 68%, var(--dw-band-ink));
	}
	.maker-objs {
		margin-top: 0.45rem;
		width: 100%;
		border-top: 1px solid rgb(255 255 255 / 0.14);
		padding-top: 0.35rem;
		font-size: 0.68rem;
		line-height: 1.25;
		color: rgb(218 226 238 / 0.85);
	}
	.slot {
		border: 1.5px dashed var(--plate-line, var(--line-strong));
		color: var(--on-plate-soft, var(--ink-soft));
		background: rgb(10 16 28 / 0.35);
	}
	.slot.onTable {
		border-color: var(--dw-line);
		color: var(--on-plate-soft);
	}
</style>
