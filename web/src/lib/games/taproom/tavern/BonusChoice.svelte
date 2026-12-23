<!--
	Evening 2, 3, 5 or 7: the Moon's two gifts, as what they are (the card you'd get, or a die),
	where the tables are before anyone sits. One is tapped, the bar confirms it.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/taproom.js';
	import CardFace from '../CardFace.svelte';
	import { RULES, TURN_TRACK } from '../data.js';
	import Die from '../Die.svelte';
	import type { Planner } from '../planner.svelte.js';

	let { pub, me, plan }: { pub: PublicView; me: number; plan: Planner } = $props();
	const evening = $derived(TURN_TRACK[pub.turn - 1]);
	const kindOf = (text: string) =>
		(['barback', 'dishwasher', 'table', 'brewer'] as const).find((k) =>
			text.toLowerCase().includes(k)
		);
</script>

<div class="gifts">
	{#each evening?.options ?? [] as text, i (i)}
		{@const kind = kindOf(text)}
		<button
			type="button"
			class="gift"
			class:pressed={plan.staged?.from === `bonus:${i}`}
			disabled={!plan.myMove}
			data-tut="bonus:{i}"
			onclick={() => plan.choose(i)}
		>
			<span class="face">
				{#if kind}<CardFace {kind} width={null} />
				{:else if text.includes('guest')}<CardFace face={RULES.guestBase} width={null} />
				{:else}<span class="extra"><Die value={5} seat={me} size={null} /></span>{/if}
			</span>
			<b>{text}</b>
			<small>{evening?.why?.[i]}</small>
		</button>
	{/each}
</div>

<style>
	.gifts {
		display: flex;
		height: 100%;
		align-items: center;
		justify-content: center;
		gap: 1rem;
	}
	.gift {
		--w: min((100cqh - 5.5rem) / 1.4, 40cqw - 1rem, 11.5rem);
		display: grid;
		width: max(var(--w), min(42cqw, 13rem));
		justify-items: center;
		gap: 0.2rem;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.75rem;
		background: var(--surface);
		padding: 0.6rem;
		box-shadow: var(--ui-panel-shadow);
	}
	.gift:not(:disabled):hover {
		translate: 0 -2px;
	}
	.pressed {
		outline: 3px solid var(--accent);
		outline-offset: 2px;
	}
	.face {
		width: var(--w);
	}
	.extra {
		--die: 45%;
		display: grid;
		aspect-ratio: 5 / 7;
		place-items: center;
		border-radius: 0.6rem;
		background: var(--surface-2);
		--die: calc(var(--w) * 0.5);
	}
	b {
		font-size: 0.95rem;
	}
	small {
		min-height: 2.3em;
		color: var(--ink-soft);
		font-size: 0.78rem;
		line-height: 1.15;
	}
	/* a low hall (a phone, a small laptop): the words stand beside a card as tall as the hall */
	@container (max-height: 13rem) {
		.gifts {
			gap: 0.5rem;
		}
		.gift {
			--w: min((100cqh - 1.6rem) / 1.4, 8.6rem);
			width: min(50cqw - 0.5rem, 19rem);
			grid-template: auto 1fr / var(--w) minmax(0, 1fr);
			justify-items: start;
			column-gap: 0.45rem;
			padding: 0.4rem;
			text-align: left;
		}
		.face {
			grid-row: 1 / 3;
		}
		b {
			font-size: 0.85rem;
			line-height: 1.15;
		}
		small {
			font-size: 0.75rem;
		}
	}
</style>
