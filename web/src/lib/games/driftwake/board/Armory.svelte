<!-- The Armory: six ship parts, three crew, the hired hands with two players or alone, and the decks. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';
	import Pile from '../Pile.svelte';
	import { DECK_HELP } from '../explain.js';
	import type { Reading } from '../ReadSheet.svelte';
	import { KIND_TEXT, crewOf, faceName, kindOf } from '../data.js';

	const faceTip = (face: number | null) => {
		if (face === null) return null;
		const cr = crewOf(face);
		if (cr) return `${cr.name} (${cr.role}, ${cr.cost} Credits): ${cr.text}`;
		const k = kindOf(face);
		return k ? `${faceName(face)}: ${KIND_TEXT[k]}` : null;
	};

	interface Props {
		pub: PublicView;
		/** Armory slots that can be tapped (buy or swap), and the one picked. */
		armory: Set<number>;
		armoryPick: number | null;
		onarmory?: (slot: number) => void;
		crew: Set<number>;
		crewPick: number | null;
		oncrew?: (card: number) => void;
		merc: Set<number>;
		mercPick: number | null;
		onmerc?: (card: number) => void;
		/** Opens a card that can't be tapped for anything else. */
		onread: (reading: Reading) => void;
		/** Opens the discards and the supply. */
		onpiles: () => void;
	}
	let {
		pub,
		armory,
		armoryPick,
		onarmory,
		crew,
		crewPick,
		oncrew,
		merc,
		mercPick,
		onmerc,
		onread,
		onpiles
	}: Props = $props();
	const armoryTitle = $derived(pub.mode === 'crew' ? 'The Armory' : 'The Armory and hired hands');
	/** The crew row's columns on a wide board: three crew, then every hired hand, so a fourth
	 * hand never wraps onto a new row that pushes the board into a scrollbar. */
	const cols = $derived(Math.max(6, 3 + (pub.mode === 'crew' ? 0 : pub.mercRow.length)));
</script>

<section class="armory" aria-label={armoryTitle} data-tut="armory">
	<ul class="row grid gap-2">
		{#each pub.armory as id, slot (slot)}
			<li class="armory-cell min-w-0" data-tut="armory-{slot}">
				<ShipPartCard
					{id}
					onTable
					empty="No ship part"
					active={armory.has(slot)}
					selected={armoryPick === slot}
					reads={!(armory.has(slot) && onarmory)}
					onclick={armory.has(slot) && onarmory
						? () => onarmory(slot)
						: id !== null
							? () => onread({ shipPart: id })
							: undefined}
				/>
			</li>
		{/each}
	</ul>
	<ul class="row crew-row mt-2 grid gap-2" style:--cols={cols} aria-label="Crew for hire">
		{#each pub.crewRow as c (c.card)}
			<li class="armory-cell min-w-0" data-tut="crew-{c.face}">
				<button
					type="button"
					class="pick block w-full rounded-xl"
					class:selected={crewPick === c.card}
					aria-pressed={crew.has(c.card) ? crewPick === c.card : undefined}
					aria-label={`${faceName(c.face)}`}
					{@attach tooltip(faceTip(c.face))}
					onclick={() =>
						crew.has(c.card) && oncrew
							? oncrew(c.card)
							: c.face !== null && onread({ face: c.face })}
				>
					<CardFace face={c.face} />
				</button>
			</li>
		{/each}
		{#each Array(Math.max(0, 3 - pub.crewRow.length)) as _, i (i)}
			<li class="armory-cell min-w-0" aria-hidden="true">
				<div class="empty-slot aspect-[2/3] w-full rounded-xl"></div>
			</li>
		{/each}
		{#if pub.mode !== 'crew'}
			{#each pub.mercRow as c (c.card)}
				<li class="armory-cell min-w-0">
					<button
						type="button"
						class="pick block w-full rounded-xl"
						class:selected={mercPick === c.card}
						aria-pressed={merc.has(c.card) ? mercPick === c.card : undefined}
						aria-label={`Hired hand: ${faceName(c.face)}`}
						{@attach tooltip(faceTip(c.face))}
						onclick={() =>
							merc.has(c.card) && onmerc
								? onmerc(c.card)
								: c.face !== null && onread({ face: c.face })}
					>
						<CardFace face={c.face} />
					</button>
				</li>
			{/each}
		{/if}
		<li class="decks col-span-full flex flex-wrap items-end justify-end gap-4 pr-1">
			<Pile n={pub.contractsLeft} label="contracts" help={DECK_HELP.contracts} />
			<Pile n={pub.shipPartsLeft} label="shipParts" help={DECK_HELP.shipParts} />
			<Pile n={pub.crewLeft} label="crew" help={DECK_HELP.crew} />
			{#if pub.mode !== 'crew'}<Pile n={pub.mercLeft} label="hands" help={DECK_HELP.hands} />{/if}
			<button
				type="button"
				class="piles flex min-h-14 flex-col justify-center rounded-md px-3 text-xs font-semibold"
				aria-label="Discards and supply"
				onclick={onpiles}
			>
				Discards<span class="font-normal">and supply</span>
			</button>
		</li>
	</ul>
</section>

<style>
	.piles {
		background: var(--dw-panel);
		border: 1.5px solid var(--dw-line);
		color: var(--on-table);
		cursor: pointer;
	}
	.piles:hover {
		border-color: var(--accent);
	}
	.row {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.empty-slot {
		border: 1.5px dashed var(--dw-line);
		background: rgb(10 16 28 / 0.25);
	}
	@container board (min-width: 36rem) {
		.row {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
		.crew-row {
			grid-template-columns: repeat(var(--cols, 6), minmax(0, 1fr));
		}
		.decks {
			grid-column: span 3;
			--pile-w: clamp(2.5rem, 4.5cqw, 5rem);
		}
	}
	@container board (max-width: 35.99rem) {
		.decks {
			gap: 0.75rem;
		}
	}
	.pick {
		outline: 2px solid transparent;
		outline-offset: 2px;
	}
	.pick:not(:disabled) {
		cursor: pointer;
	}
	.pick:not(:disabled):hover {
		outline-color: color-mix(in srgb, var(--accent) 50%, transparent);
	}
	.pick.selected {
		outline-color: var(--accent);
	}
</style>
