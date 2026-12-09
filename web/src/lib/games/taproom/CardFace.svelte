<!--
	A card as it lies on a table: a Regular, a Guest, a stack of Nobles (`count`), or a Tavern card
	(`kind`). Top: what it costs and its points; middle: who it is; bottom: the die it asks for and
	the Thalers it pays. Dice on it (`children`) lie over the middle. `back` draws a card face down.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { KIND_NAME, type Kind } from '#lib/engine/taproom.js';
	import Chip from './Chip.svelte';
	import Die from './Die.svelte';
	import { bonusShort, seatedOf, tavernOf } from './data.js';

	interface Props {
		face?: number | null;
		kind?: Kind;
		/** Nobles in the stack. */
		count?: number;
		/** Width in px; the card is 1 : 1.5. */
		width?: number;
		back?: boolean;
		/** A label on the back ("Deck 11"). */
		note?: string;
		dim?: boolean;
		glow?: boolean;
		children?: Snippet;
	}
	let {
		face = null,
		kind,
		count = 1,
		width = 96,
		back = false,
		note = '',
		dim = false,
		glow = false,
		children
	}: Props = $props();

	const seated = $derived(face === null || kind ? null : seatedOf(face));
	const tavern = $derived(kind ? tavernOf(kind) : null);
	const tone = $derived(
		tavern ? (kind === 'brewer' ? 'brewer' : 'tavern') : seated ? seated.type : 'tavern'
	);
	const title = $derived(
		tavern && kind
			? KIND_NAME[kind]
			: seated?.type === 'noble'
				? count > 1
					? `${count} Nobles`
					: 'Noble'
				: seated?.type === 'guest'
					? 'Guest'
					: seated
						? 'Regular'
						: ''
	);
	const label = $derived(
		back
			? `Face-down card${note ? `: ${note}` : ''}`
			: tavern
				? `${title}, ${tavern.cost} Thalers`
				: seated
					? `${title}: needs a ${seated.die}, pays ${seated.pay} Thalers${
							seated.type === 'guest' ? `, costs ${seated.cost} Beer` : ''
						}`
					: 'Card'
	);
	const u = $derived(Math.round(width * 0.22));
</script>

{#if back}
	<span class="card back" style="--w:{width}px" role="img" aria-label={label}>
		{#if note}<b>{note}</b>{/if}
	</span>
{:else}
	<span
		class="card {tone}"
		class:dim
		class:glow
		style="--w:{width}px"
		role="img"
		aria-label={label}
	>
		<span class="top">
			{#if tavern}<Chip kind="thaler" n={tavern.cost} size={u} />
			{:else if seated?.type === 'guest'}<Chip kind="beer" n={seated.cost} size={u} />{/if}
			<span class="grow"></span>
			{#if tavern ? tavern.vp : seated?.vp}<Chip
					kind="vp"
					n={tavern ? tavern.vp : (seated?.vp ?? 0)}
					size={u}
				/>{/if}
		</span>
		<span class="art">
			<svg viewBox="0 0 40 30" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
				<circle cx="20" cy="12" r="6.5" fill="var(--ink-c)" />
				<path d="M6 30c0-8 6-12 14-12s14 4 14 12z" fill="var(--ink-c)" />
			</svg>
			{#if width >= 70}<span class="name">{title}</span>{/if}
			{#if seated?.type === 'guest' && seated.bonus.type !== 'none'}
				<span class="bonus">{bonusShort(seated.bonus)}</span>
			{/if}
		</span>
		<span class="foot">
			{#if seated}
				<span class="need"><Die value={seated.die} size={Math.round(width * 0.2)} />1x</span>
				<span class="grow"></span>
				<Chip kind="thaler" n={seated.pay} size={u} />
			{:else if tavern && kind}
				<span class="grow"></span>
			{/if}
		</span>
		{@render children?.()}
	</span>
{/if}

<style>
	.card {
		position: relative;
		display: flex;
		flex: none;
		flex-direction: column;
		gap: 0.15rem;
		box-sizing: border-box;
		width: var(--w);
		height: calc(var(--w) * 1.5);
		padding: calc(var(--w) * 0.05);
		border-radius: calc(var(--w) * 0.08);
		background: var(--tp-paper);
		color: var(--tp-ink);
		font-size: max(0.6rem, calc(var(--w) * 0.12));
		box-shadow: 0 2px 0 rgb(0 0 0 / 0.4);
		--ink-c: var(--tp-regular);
		--bg-c: var(--tp-regular-2);
	}
	.guest {
		--ink-c: var(--tp-guest);
		--bg-c: var(--tp-guest-2);
	}
	.noble {
		--ink-c: var(--tp-noble);
		--bg-c: var(--tp-noble-2);
	}
	.tavern {
		--ink-c: var(--tp-wood-2);
		--bg-c: var(--tp-regular-2);
	}
	.brewer {
		--ink-c: var(--tp-water);
		--bg-c: var(--tp-brewer);
	}
	.top,
	.foot {
		display: flex;
		align-items: center;
		min-height: calc(var(--w) * 0.22);
	}
	.grow {
		flex: 1;
	}
	.art {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		border-radius: calc(var(--w) * 0.06);
		background: var(--bg-c);
	}
	.art svg {
		width: 100%;
		height: 100%;
		display: block;
	}
	.name {
		position: absolute;
		inset: auto 0 0.1rem;
		text-align: center;
		font-weight: 700;
		line-height: 1.1;
	}
	.bonus {
		position: absolute;
		top: 0.1rem;
		left: 50%;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: var(--tp-paper);
		padding: 0 0.25rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.need {
		display: inline-flex;
		align-items: center;
		gap: 0.1rem;
		border-radius: 0.3rem;
		background: rgb(255 255 255 / 0.7);
		padding: 0 0.15rem;
		font-weight: 700;
		color: color-mix(in srgb, var(--tp-go) 55%, black);
	}
	.back {
		display: grid;
		place-items: center;
		border: 3px solid var(--tp-paper);
		background: repeating-linear-gradient(45deg, var(--tp-wood) 0 6px, var(--tp-wood-2) 6px 12px);
		color: var(--tp-paper);
		text-align: center;
		line-height: 1.1;
	}
	.dim {
		opacity: 0.5;
	}
	.glow {
		box-shadow:
			0 0 0 3px var(--accent),
			0 2px 0 rgb(0 0 0 / 0.4);
	}
</style>
