<!--
	Evening 2, 3, 5 or 7: the Moon's two gifts, as what they are (the card you'd get, or a die),
	where the tables are before anyone sits. One is tapped, the bar confirms it.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/taproom.js';
	import ActMark from '#lib/design/ActMark.svelte';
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
				{#if plan.myMove && !plan.staged}<ActMark radius={12} />{/if}
			</span>
			<span class="words"><b>{text}</b><small>{evening?.why?.[i]}</small></span>
		</button>
	{/each}
</div>

<style>
	/* the gift is the thing itself, large; its words are a plate under it, never a box round it */
	.gifts {
		display: flex;
		height: 100%;
		align-items: center;
		justify-content: center;
		gap: 1.6rem;
	}
	.gift {
		--w: min((100cqh - 4.6rem) / 1.4, 42cqw - 1rem, 12rem);
		position: relative;
		display: grid;
		width: max(var(--w), 8.5rem);
		justify-items: center;
		border-radius: 0.8rem;
		text-align: center;
		transition: translate 0.15s;
	}
	.gift:not(:disabled):hover {
		translate: 0 -4px;
	}
	.pressed .face {
		border-radius: 0.8rem;
		outline: 4px solid var(--accent);
		outline-offset: 2px;
	}
	.face {
		position: relative;
		width: var(--w);
		filter: drop-shadow(0 8px 10px color-mix(in srgb, var(--shadow-ink) 55%, transparent));
	}
	.extra {
		--die: calc(var(--w) * 0.62);
		display: grid;
		aspect-ratio: 5 / 7;
		place-items: center;
	}
	.words {
		z-index: 1;
		display: grid;
		width: 100%;
		margin-top: 0.45rem;
		border-radius: 0.6rem;
		background: var(--surface);
		padding: 0.35rem 0.6rem;
		line-height: 1.2;
	}
	b {
		font: 800 1.05rem/1.15 var(--font-brand);
	}
	small {
		color: var(--ink-soft);
		font-size: 0.8rem;
	}
	/* a low hall (a phone, a small laptop): the words stand beside a card as tall as the hall */
	@container (max-height: 13rem) {
		.gifts {
			gap: 0.6rem;
		}
		.gift {
			--w: min((100cqh - 0.6rem) / 1.4, 8.6rem, 24cqw);
			display: flex;
			width: auto;
			max-width: calc(50cqw - 0.5rem);
			align-items: center;
			gap: 0.4rem;
			text-align: left;
		}
		.face {
			flex: none;
		}
		.words {
			margin: 0;
			padding: 0.35rem 0.45rem;
		}
		b {
			font-size: 0.88rem;
		}
		small {
			font-size: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.gift {
			transition: none;
		}
	}
</style>
