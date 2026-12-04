<!-- The Yard: six modules, three crew, the hired hands with two players or alone, and the decks. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import ModuleCard from '../ModuleCard.svelte';
	import Pile from '../Pile.svelte';
	import { DECK_HELP } from '../explain.js';
	import type { Reading } from '../ReadSheet.svelte';
	import { faceName } from '../data.js';

	interface Props {
		pub: PublicView;
		/** Yard slots that can be tapped (buy or swap), and the one picked. */
		yard: Set<number>;
		yardPick: number | null;
		onyard?: (slot: number) => void;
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
		yard,
		yardPick,
		onyard,
		crew,
		crewPick,
		oncrew,
		merc,
		mercPick,
		onmerc,
		onread,
		onpiles
	}: Props = $props();
	const yardTitle = $derived(pub.mode === 'crew' ? 'The Yard' : 'The Yard and hired hands');
</script>

<section class="yard" aria-label={yardTitle}>
	<ul class="row grid gap-2">
		{#each pub.yard as id, slot (slot)}
			<li class="yard-cell min-w-0">
				<ModuleCard
					{id}
					onTable
					empty="No module"
					active={yard.has(slot)}
					selected={yardPick === slot}
					reads={!(yard.has(slot) && onyard)}
					onclick={yard.has(slot) && onyard
						? () => onyard(slot)
						: id !== null
							? () => onread({ module: id })
							: undefined}
				/>
			</li>
		{/each}
	</ul>
	<ul class="row mt-2 grid gap-2" aria-label="Crew for hire">
		{#each pub.crewRow as c (c.card)}
			<li class="yard-cell min-w-0">
				<button
					type="button"
					class="pick block w-full rounded-lg"
					class:selected={crewPick === c.card}
					aria-pressed={crew.has(c.card) ? crewPick === c.card : undefined}
					aria-label={`${faceName(c.face)}`}
					onclick={() =>
						crew.has(c.card) && oncrew
							? oncrew(c.card)
							: c.face !== null && onread({ face: c.face })}
				>
					<CardFace face={c.face} />
				</button>
			</li>
		{/each}
		{#if pub.mode !== 'crew'}
			{#each pub.mercRow as c (c.card)}
				<li class="yard-cell min-w-0">
					<button
						type="button"
						class="pick block w-full rounded-lg"
						class:selected={mercPick === c.card}
						aria-pressed={merc.has(c.card) ? mercPick === c.card : undefined}
						aria-label={`Hired hand: ${faceName(c.face)}`}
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
			<Pile n={pub.jobsLeft} label="jobs" help={DECK_HELP.jobs} />
			<Pile n={pub.modulesLeft} label="modules" help={DECK_HELP.modules} />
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
	.yard-cell {
		height: clamp(6.25rem, 18cqh, 13rem);
	}
	@container board (min-width: 40rem) {
		.row {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
		.decks {
			grid-column: span 3;
		}
	}
	/* a narrow board: names, prices and what a module adds; a tap reads the rest */
	@container board (max-width: 39.99rem) {
		.yard-cell {
			height: 5.5rem;
		}
		.yard-cell :global(.module) {
			min-height: 0;
		}
		.yard-cell :global(.paper .role),
		.yard-cell :global(.paper .text),
		.yard-cell :global(.module .maker) {
			display: none;
		}
		.yard-cell :global(.module .text) {
			display: none;
		}
	}
	/* four jobs across there is height for a line or two of what each module does */
	@container board (min-width: 28rem) and (max-width: 39.99rem) {
		.yard-cell {
			height: 6rem;
		}
		.yard-cell :global(.module .text) {
			display: -webkit-box;
			-webkit-line-clamp: 2;
			line-clamp: 2;
		}
	}
	@container board (max-width: 39.99rem) {
		.decks {
			gap: 0.75rem;
		}
	}
	.yard-cell .pick {
		height: 100%;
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
	/* a short window: the cards keep their names and tap to be read in full */
	@media (min-width: 640px) {
		@container (max-height: 640px) {
			.yard-cell :global(.paper .role),
			.yard-cell :global(.paper .text) {
				display: none;
			}
			.yard-cell :global(.module .text) {
				-webkit-line-clamp: 2;
				line-clamp: 2;
			}
		}
	}
</style>
