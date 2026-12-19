<!--
	A contract on the Dispatch (M16 Option A — Full-Art Cinema): full-bleed 3:2 painted artwork,
	centered kind & bold title over a top scrim, and centered requirement chips, hazard dice and
	larger painted Prestige/Credits/Bonus tokens over a bottom scrim. `left` (a running contract)
	shows what is still needed instead; met requirements show hollow with a check.
-->
<script lang="ts">
	import { tooltip } from '#lib/design/tooltip.js';
	import Glyph from './Glyph.svelte';
	import { CONTRACT_KIND_NAME, REQS, REQ_NAME, contract } from './data.js';
	import { contractHelp } from './explain.js';
	import { paint } from './paint.js';

	interface Props {
		id: number;
		/** Still needed, per requirement, while it runs. */
		left?: number[] | null;
		selected?: boolean;
		/** Tappable now. */
		active?: boolean;
		/** Under negotiation or running. */
		marked?: boolean;
		onclick?: () => void;
		/** The click only opens it to read: not a choice, so not pressed or unpressed. */
		reads?: boolean;
	}
	let {
		id,
		left = null,
		selected = false,
		active = false,
		marked = false,
		onclick,
		reads = false
	}: Props = $props();
	const j = $derived(contract(id));
	const need = $derived(
		REQS.map((r, i) => ({ r, n: left ? left[i] : j.need[i], printed: j.need[i] })).filter(
			(x) => x.printed > 0
		)
	);
	const label = $derived(
		`${j.name}, ${CONTRACT_KIND_NAME[j.kind]}: needs ${need.map((x) => `${x.n} ${REQ_NAME[x.r]}`).join(', ')}; ${j.dice} hazard ${j.dice === 1 ? 'die' : 'dice'}; pays ${j.prestige} Prestige, ${j.credits} Credits${j.bonus ? `, ${j.bonus} bonus card` : ''}`
	);
</script>

<svelte:element
	this={onclick ? 'button' : 'div'}
	type={onclick ? 'button' : undefined}
	class="contract relative flex w-full flex-col justify-between overflow-hidden rounded-xl text-center"
	class:selected
	class:active
	class:marked
	aria-label={label}
	aria-pressed={onclick && !reads ? selected : undefined}
	{@attach tooltip(contractHelp(id))}
	{onclick}
	role={onclick ? undefined : 'group'}
>
	<img src={paint.contract(j.kind)} alt="" class="art-bg" />
	<span class="top relative z-1 flex flex-col items-center">
		<span class="kind">{CONTRACT_KIND_NAME[j.kind]}</span>
		<span class="name">{j.name}</span>
	</span>
	<span class="bot relative z-1 flex flex-col items-center gap-1">
		<span class="chips flex flex-wrap justify-center gap-1">
			{#each need as x (x.r)}
				<span class="chip" class:met={left && x.n === 0} style:--tone="var(--dw-{x.r})">
					<Glyph name={x.r} size={13} />
					<span class="num">{left && x.n === 0 ? '✓' : x.n}</span>
				</span>
			{/each}
		</span>
		<span class="meta flex w-full items-center justify-between gap-x-1">
			<span class="flex items-center gap-0.5">
				{#each Array(j.dice) as _, i (i)}<Glyph name="hazard" size={14} tone />{/each}
				{#if !j.dice}<span class="soft">no dice</span>{/if}
			</span>
			<span class="rewards flex items-center gap-2 num">
				{#if j.prestige}
					<span class="tok"><img src={paint.prestige()} alt="" class="tok-img" />{j.prestige}</span>
				{/if}
				<span class="tok"><img src={paint.credits()} alt="" class="tok-img" />{j.credits}</span>
				{#if j.bonus}
					<span class="tok"><img src={paint.bonus()} alt="" class="tok-img" />{j.bonus}</span>
				{/if}
			</span>
		</span>
	</span>
</svelte:element>

<style>
	.contract {
		container-type: inline-size;
		aspect-ratio: 3 / 2;
		background: var(--dw-space);
		color: var(--dw-band-ink);
		box-shadow: var(--shadow-card, 0 6px 16px rgb(0 0 0 / 0.45));
		border: 1.5px solid color-mix(in srgb, var(--dw-prestige) 48%, var(--dw-line));
		outline: 2px solid transparent;
		outline-offset: 2px;
	}
	.contract.active {
		cursor: pointer;
	}
	.contract.active:hover {
		outline-color: color-mix(in srgb, var(--accent) 65%, transparent);
	}
	.contract.selected,
	.contract.marked {
		outline-color: var(--dw-prestige);
	}
	.art-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center;
	}
	.top {
		padding: clamp(0.24rem, 1.8cqw, 0.55rem) clamp(0.4rem, 2.5cqw, 0.85rem)
			clamp(0.34rem, 2.4cqw, 0.75rem);
		background: linear-gradient(
			180deg,
			rgb(9 14 24 / 0.88) 0%,
			rgb(9 14 24 / 0.55) 72%,
			transparent 100%
		);
	}
	.kind {
		font-size: clamp(0.5rem, 3cqw, 0.92rem);
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: var(--dw-prestige);
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.9);
		line-height: 1.05;
	}
	.name {
		max-width: 100%;
		text-wrap: balance;
		font-size: clamp(0.76rem, 5.2cqw, 1.55rem);
		font-weight: 800;
		line-height: 1.1;
		color: var(--dw-band-ink);
		text-shadow: 0 2px 6px rgb(0 0 0 / 0.95);
	}
	.bot {
		padding: clamp(0.3rem, 2.2cqw, 0.7rem) clamp(0.4rem, 2.5cqw, 0.85rem)
			clamp(0.28rem, 2cqw, 0.65rem);
		gap: clamp(0.2rem, 1.5cqw, 0.45rem);
		background: linear-gradient(
			0deg,
			rgb(9 14 24 / 0.96) 0%,
			rgb(9 14 24 / 0.8) 76%,
			transparent 100%
		);
	}
	.soft {
		font-size: clamp(0.62rem, 3.8cqw, 1.05rem);
		color: rgb(238 242 248 / 0.78);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: clamp(0.18rem, 1.2cqw, 0.35rem);
		padding: clamp(0.04rem, 0.4cqw, 0.14rem) clamp(0.28rem, 2.2cqw, 0.65rem);
		border-radius: 999px;
		font-size: clamp(0.68rem, 4.3cqw, 1.25rem);
		font-weight: 800;
		line-height: 1.25;
		color: var(--dw-band-ink);
		background: color-mix(in srgb, var(--tone) 34%, rgb(12 18 30 / 0.92));
		border: 1.5px solid var(--tone);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.45);
	}
	.chip :global(svg) {
		width: clamp(12px, 4.5cqw, 22px);
		height: clamp(12px, 4.5cqw, 22px);
		color: color-mix(in srgb, var(--tone) 60%, var(--dw-band-ink));
	}
	.meta :global(svg) {
		width: clamp(13px, 4.8cqw, 24px);
		height: clamp(13px, 4.8cqw, 24px);
	}
	.chip.met {
		background: rgb(12 18 30 / 0.75);
		border-style: dashed;
		opacity: 0.82;
	}
	.tok {
		display: inline-flex;
		align-items: center;
		gap: clamp(0.16rem, 1cqw, 0.32rem);
		font-size: clamp(0.72rem, 4.5cqw, 1.3rem);
		font-weight: 800;
		line-height: 1.1;
		color: var(--dw-band-ink);
	}
	.tok-img {
		width: clamp(0.82rem, 5.4cqw, 1.55rem);
		height: clamp(0.82rem, 5.4cqw, 1.55rem);
		object-fit: contain;
		filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.65));
	}
	@container (max-width: 162px) {
		.kind {
			display: none;
		}
		.top {
			padding: 0.2rem 0.3rem 0.3rem;
		}
		.bot {
			padding: 0.24rem 0.3rem 0.22rem;
			gap: 0.14rem;
		}
	}
</style>
