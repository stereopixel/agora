<!--
	A Taproom card on the shared `GameCard`: its cost by its name, what it brings and its points on the
	type line, and in the box what it does or, for a guest, the die they want and what they pay.
	`width` null: it fills its box. Dice on it (`children`) sit over the art.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import GameCard from '#lib/design/GameCard.svelte';
	import { KIND_NAME, type Kind } from '#lib/engine/taproom.js';
	import Die from './Die.svelte';
	import { STAFF_TEXT, bonusText, seatedOf, tavernOf } from './data.js';
	import { paint } from './paint.js';

	interface Props {
		face?: number | null;
		kind?: Kind;
		/** Nobles in the stack. */
		count?: number;
		/** Width in px (the card is 2 : 3); null: its box's. */
		width?: number | null;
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
	const toneVar = $derived(
		tavern
			? kind === 'brewer'
				? 'var(--tp-water)'
				: 'var(--tp-wood-2)'
			: seated?.type === 'noble'
				? 'var(--tp-noble)'
				: seated?.type === 'guest'
					? 'var(--tp-guest)'
					: 'var(--tp-regular)'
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
	const effect = $derived(
		tavern && kind
			? STAFF_TEXT[kind]
			: seated?.type === 'noble'
				? 'All your Nobles share one table'
				: ''
	);
	const vp = $derived(tavern ? tavern.vp : (seated?.vp ?? 0));
	/** What it costs: Thalers for staff, Beer for a guest. */
	const price = $derived(tavern ? tavern.cost : seated?.type === 'guest' ? seated.cost : null);
	const bonus = $derived(
		seated?.type === 'guest' && seated.bonus.type !== 'none' ? bonusText(seated.bonus) : ''
	);
	const label = $derived(
		back
			? `Face-down card${note ? `: ${note}` : ''}`
			: tavern
				? `${title}, ${tavern.cost} Thalers${effect ? `: ${effect}` : ''}`
				: seated
					? `${title}: needs a ${seated.die}, pays ${seated.pay} Thalers${
							seated.type === 'guest' ? `, costs ${seated.cost} Beer` : ''
						}`
					: 'Card'
	);
	const artSrc = $derived(
		tavern && kind
			? paint.card({ kind })
			: seated
				? paint.card({
						type: seated.type,
						die: seated.die,
						cost: seated.type === 'guest' ? seated.cost : undefined,
						bonus: seated.type === 'guest' ? seated.bonus : undefined
					})
				: null
	);
</script>

{#snippet cost()}
	<img src={paint.chip(tavern ? 'thaler' : 'beer')} alt="" />{price}
{/snippet}
{#snippet side()}<img src={paint.chip('vp')} alt="" />{vp}{/snippet}
{#snippet rules()}
	{#if seated}
		<span class="wants">
			<span class="need"><Die value={seated.die} size={null} /></span>
			<span class="pay num">
				<small>pays</small><img src={paint.chip('thaler')} alt="" />{seated.pay}
			</span>
		</span>
	{/if}
{/snippet}

<span class="tp-wrap" style="--w:{width === null ? '100%' : `${width}px`}">
	{#if back}
		<GameCard back={paint.cardBack()} {note} {label} />
	{:else}
		<GameCard
			art={artSrc}
			pos="50% 18%"
			name={title}
			cost={price === null ? undefined : cost}
			kind={tavern ? 'Staff' : bonus ? `Now: ${bonus}` : vp ? 'Worth' : ''}
			side={vp ? side : undefined}
			text={effect}
			rules={seated ? rules : undefined}
			keep={!!seated && !effect}
			tone={toneVar}
			{dim}
			lit={glow}
			{label}
			{children}
		/>
	{/if}
</span>

<style>
	.tp-wrap {
		display: inline-block;
		flex: none;
		width: var(--w);
	}
	.wants {
		display: flex;
		align-items: center;
		justify-content: space-between;
		font-weight: 800;
	}
	.need {
		--die: clamp(1.1rem, 17cqw, 2.2rem);
	}
	.pay {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
	}
	.pay small {
		font-size: 0.75rem;
		font-weight: 600;
	}
	@container card (max-width: 5.3rem) {
		.pay small {
			display: none;
		}
	}
	.pay img {
		width: clamp(0.9rem, 11cqw, 1.5rem);
	}
</style>
