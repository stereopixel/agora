<!--
	The dice rolling, big, over the middle of the board (`Happenings.rolling`): they tumble through
	random faces, land on the roll, and the total pops in ("8", or "7: the robber"); then it fades and
	the dice beside the board show it. They're yellow and red: thrown in pixels (`DiceRoll`) in the
	base game, tumbling with the event die in Ashfleet. Inside the
	board's box, `pointer-events: none`, so the board never moves and stays playable; decoration
	(`aria-hidden`), the log says the roll (`BeatCard`). Under reduced motion: the landed dice, no
	tumble.
-->
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import BeatCard from '#lib/design/table/BeatCard.svelte';
	import Die from './Die.svelte';
	import DiceRoll from '#lib/fx/DiceRoll.svelte';
	import { MATERIALS } from '#lib/fx/palettes.js';
	import EventDie from './ashfleet/EventDie.svelte';
	import type { Happenings } from './events.svelte.js';

	interface Props {
		rolling: Happenings['rolling'];
		ash: boolean;
		/** The seat that rolled, named. */
		who: string;
	}
	let { rolling, ash, who }: Props = $props();
	const still = new MediaQuery('(prefers-reduced-motion: reduce)');

	const face = () => 1 + Math.floor(Math.random() * 6);
	let tumble = $state<[number, number, number]>([1, 1, 0]);
	$effect(() => {
		if (!rolling || rolling.landed || still.current) return;
		const t = setInterval(() => (tumble = [face(), face(), face() - 1]), 75);
		return () => clearInterval(t);
	});
	const landed = $derived(!!rolling && (rolling.landed || still.current));
	const dice = $derived(
		rolling && landed ? rolling.beat.dice : ([tumble[0], tumble[1]] as [number, number])
	);
	const total = $derived(rolling ? rolling.beat.dice[0] + rolling.beat.dice[1] : 0);
</script>

{#if rolling}
	{#key rolling.id}
		<BeatCard ms={1900}>
			{#snippet children(calm)}
				<div class="roll" class:landed class:still={calm}>
					<span class="who">{who} rolled</span>
					{#if !ash}
						<!-- the base game: the yellow and red dice thrown in pixels (docs/fx.md) -->
						<DiceRoll
							dice={[
								{
									value: rolling.beat.dice[0],
									seat: null,
									token: '--die-yellow',
									pip: MATERIALS.pipDark
								},
								{ value: rolling.beat.dice[1], seat: null, token: '--die-red' }
							]}
							still={calm || still.current}
							sound={false}
							px={3}
							seed={rolling.id * 7 + rolling.beat.dice[0]}
						/>
					{:else}<span class="dice">
							<span class="die d0"><Die n={dice[0]} tone="yellow" /></span>
							<span class="die d1"><Die n={dice[1]} tone="red" /></span>
							<span class="die d2">
								<EventDie
									face={landed && rolling.beat.face !== null ? rolling.beat.face : tumble[2]}
								/>
							</span>
						</span>{/if}
					<span class="total" class:seven={total === 7}>
						{#if landed}{total}{#if total === 7}<small>the robber</small>{/if}{/if}
					</span>
				</div>
			{/snippet}
		</BeatCard>
	{/key}
{/if}

<style>
	.roll {
		--die-size: clamp(3rem, 9vmin, 4.75rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
	}
	.who {
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.dice {
		display: flex;
		gap: 0.6rem;
	}
	.die {
		display: inline-flex;
		animation: tumble 0.25s linear infinite;
	}
	.d1 {
		animation-direction: reverse;
		animation-duration: 0.3s;
	}
	.d2 {
		animation-duration: 0.35s;
	}
	.landed .die {
		animation: land 0.45s cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}
	.total {
		display: flex;
		min-height: 2.6rem;
		align-items: baseline;
		gap: 0.4rem;
		font-size: 2.3rem;
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.landed .total {
		animation: pop 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}
	.total.seven {
		color: var(--danger);
	}
	.total small {
		font-size: 0.95rem;
		font-weight: 700;
	}
	@keyframes tumble {
		0% {
			transform: translateY(0) rotate(0);
		}
		50% {
			transform: translateY(-0.5rem) rotate(180deg) scale(0.9);
		}
		100% {
			transform: translateY(0) rotate(360deg);
		}
	}
	@keyframes land {
		0% {
			transform: translateY(-0.4rem) rotate(-12deg) scale(1.1);
		}
		100% {
			transform: none;
		}
	}
	@keyframes pop {
		0% {
			opacity: 0;
			transform: scale(0.5);
		}
		100% {
			opacity: 1;
			transform: none;
		}
	}
	.still .die,
	.still .total {
		animation: none;
	}
</style>
