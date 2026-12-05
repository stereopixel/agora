<!--
	A ship shipPart: its maker's colour, name, cost, the cards it adds to the deck and what it does.
	In the Armory it can be bought (or swapped); on a mat it sits in a socket. `id` null is an empty
	socket or Armory slot.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import Glyph from './Glyph.svelte';
	import { KIND_NAME, MAKER_COLOR, MAKER_NAME, shipPartDef, reqOfKind } from './data.js';
	import { shipPartHelp } from './explain.js';

	interface Props {
		id: number | null;
		selected?: boolean;
		active?: boolean;
		/** Short: name and cost only (an opponent's sockets). */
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
	const label = $derived(
		m
			? `${m.name}, ${MAKER_NAME[m.maker]}, costs ${m.cost}: ${m.text}${m.adds.length ? ` Adds ${m.adds.map((k) => KIND_NAME[k]).join(', ')}.` : ''}`
			: empty
	);
</script>

{#if !m}
	<div
		class="slot flex items-center justify-center rounded-lg text-xs"
		class:compact
		class:onTable
		aria-label={empty}
	>
		{empty}
	</div>
{:else}
	<svelte:element
		this={onclick ? 'button' : 'div'}
		type={onclick ? 'button' : undefined}
		role={onclick ? undefined : 'group'}
		class="shipPart flex w-full flex-col overflow-hidden rounded-lg text-left"
		class:full
		class:h-full={onTable}
		class:compact
		class:selected
		class:active
		style:--tone={MAKER_COLOR[m.maker]}
		aria-label={label}
		aria-pressed={onclick && !reads ? selected : undefined}
		{@attach tooltip(full ? null : shipPartHelp(id!))}
		{onclick}
	>
		<span class="head flex items-center gap-1.5 px-2 py-1">
			<span class="name line-clamp-2 min-w-0 flex-1 text-sm leading-tight font-semibold">
				{m.name}
			</span>
			<span class="cost flex items-center gap-0.5 text-xs font-bold tabular-nums">
				<Glyph name="credits" size={12} />{m.cost}
			</span>
		</span>
		{#if !compact}
			<span class="text px-2 pt-1 text-xs leading-snug">{m.text}</span>
			<span
				class="mt-auto flex flex-wrap items-center gap-x-1 px-2 pt-1 pb-1.5 text-[0.65rem] whitespace-nowrap"
			>
				<span class="maker min-w-0 truncate font-semibold">{MAKER_NAME[m.maker]}</span>
				{#each m.adds as k, i (i)}
					<span class="add" style:--add="var(--dw-{reqOfKind(k) ?? 'miss'})">
						<Glyph name={reqOfKind(k) ?? 'miss'} size={12} />{KIND_NAME[k]}
					</span>
				{/each}
			</span>
		{/if}
	</svelte:element>
{/if}

<style>
	.shipPart,
	.slot {
		min-height: 6.5rem;
	}
	.slot.onTable {
		height: 100%;
	}
	.shipPart.full .text {
		display: block;
	}
	.shipPart.compact,
	.slot.compact {
		min-height: 2.25rem;
	}
	.shipPart {
		background: var(--dw-card);
		color: var(--dw-card-ink);
		box-shadow: var(--shadow-card, 0 1px 2px rgb(0 0 0 / 0.3));
		border-top: 4px solid var(--tone);
		outline: 2px solid transparent;
		outline-offset: 2px;
	}
	.shipPart.active {
		cursor: pointer;
	}
	.shipPart.active:hover {
		outline-color: color-mix(in srgb, var(--accent) 50%, transparent);
	}
	.shipPart.selected {
		outline-color: var(--accent);
	}
	.text {
		color: color-mix(in srgb, var(--dw-card-ink) 85%, transparent);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		flex-shrink: 0;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.maker {
		color: color-mix(in srgb, var(--dw-card-ink) 70%, transparent);
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 0.1rem;
		color: var(--dw-card-ink);
	}
	.add :global(svg) {
		color: var(--add);
	}
	.slot {
		border: 1.5px dashed var(--line-strong);
		color: var(--ink-soft);
	}
	.slot.onTable {
		border-color: var(--dw-line);
		color: var(--on-table-soft);
	}
</style>
