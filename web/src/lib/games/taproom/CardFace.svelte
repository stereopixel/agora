<!--
	A Taproom card (Option T1 — Full-Art Tavern Cinema, powered by shared `ArtCard`):
	full-bleed 2:3 painted portrait, floating Beer/Thaler cost top-left and VP top-right, dark
	oak bottom scrim with centered title, staff ability / guest hire bonus, and Die + Thaler
	payout row. Dice on seated patrons (`children`) render cleanly over the middle.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArtCard from '#lib/design/ArtCard.svelte';
	import { KIND_NAME, type Kind } from '#lib/engine/taproom.js';
	import Die from './Die.svelte';
	import { bonusShort, seatedOf, tavernOf } from './data.js';
	import { paint } from './paint.js';

	const STAFF_TEXT: Record<Kind, string> = {
		brewer: '+1 Beer per die placed on the Brewer.',
		server: 'Roll +1 coloured Server die this evening.',
		barback: '+1 Beer at the start of the evening.',
		dishwasher: 'Lift any die by +1 pip (max 6).',
		table: 'Adds 1 extra seat for patrons this evening.'
	};

	interface Props {
		face?: number | null;
		kind?: Kind;
		/** Nobles in the stack. */
		count?: number;
		/** Width in px; the card is 2 : 3. */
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
				? 'Stacks on one table · 10 VP each.'
				: ''
	);
	const vp = $derived(tavern ? tavern.vp : (seated?.vp ?? 0));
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

<span class="tp-wrap" style="--w:{width}px">
	{#if back}
		<ArtCard back={paint.cardBack()} backNote={note} tone="var(--tp-paper)" {label} />
	{:else}
		<ArtCard art={artSrc} art2x={artSrc?.replace('.webp', '@2x.webp')} artPos="50% 18%" tone={toneVar} scrim="24 14 8" {dim} {glow} {label}>
			{#snippet topLeft()}
				{#if tavern}
					<span class="tp-chip num">
						<img src={paint.chip('thaler')} alt="" />{tavern.cost}
					</span>
				{:else if seated?.type === 'guest'}
					<span class="tp-chip num">
						<img src={paint.chip('beer')} alt="" />{seated.cost}
					</span>
				{/if}
			{/snippet}
			{#snippet topRight()}
				{#if vp}
					<span class="tp-chip num">
						<img src={paint.chip('vp')} alt="" />{vp}
					</span>
				{/if}
			{/snippet}
			{#snippet footer()}
				{#if width >= 66}
					<span class="title">{title}</span>
				{/if}
				{#if seated?.type === 'guest' && seated.bonus.type !== 'none'}
					<span class="bonus">Hire: {bonusShort(seated.bonus)}</span>
				{:else if effect}
					<span class="fx">{effect}</span>
				{/if}
				{#if seated}
					<span class="pay-row">
						<span class="need">
							<Die value={seated.die} size={Math.max(15, Math.round(width * 0.2))} />1×
						</span>
						<span class="pay num">
							<img src={paint.chip('thaler')} alt="" />{seated.pay}
						</span>
					</span>
				{/if}
			{/snippet}
			{@render children?.()}
		</ArtCard>
	{/if}
</span>

<style>
	.tp-wrap {
		display: inline-block;
		flex: none;
		width: var(--w);
		height: calc(var(--w) * 1.5);
	}
	.tp-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.16rem;
		height: clamp(1.15rem, 22cqw, 1.55rem);
		padding: 0 clamp(0.24rem, 5cqw, 0.42rem);
		border-radius: 999px;
		background: rgb(24 15 9 / 0.92);
		border: 1.5px solid color-mix(in srgb, var(--tp-paper) 70%, var(--tp-wood-2));
		color: var(--tp-paper);
		font-size: clamp(0.62rem, 12.5cqw, 0.82rem);
		font-weight: 800;
		box-shadow: 0 2px 5px rgb(0 0 0 / 0.6);
	}
	.tp-chip img {
		width: clamp(0.68rem, 13cqw, 0.88rem);
		height: clamp(0.68rem, 13cqw, 0.88rem);
		object-fit: contain;
	}
	.title {
		width: 100%;
		font-size: clamp(0.66rem, 14cqw, 0.94rem);
		font-weight: 800;
		line-height: 1.12;
		color: var(--tp-paper);
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.95);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bonus {
		display: inline-block;
		padding: 0.05rem 0.4rem;
		border-radius: 999px;
		background: rgb(234 179 8 / 0.24);
		border: 1px solid rgb(234 179 8 / 0.58);
		color: var(--tp-paper);
		font-size: clamp(0.54rem, 9.5cqw, 0.68rem);
		font-weight: 800;
		white-space: nowrap;
	}
	.fx {
		font-size: clamp(0.58rem, 9.8cqw, 0.72rem);
		line-height: 1.22;
		color: rgb(255 248 235 / 0.92);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pay-row {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-top: 0.2rem;
		margin-top: 0.08rem;
		border-top: 1px solid rgb(255 248 235 / 0.18);
		font-size: clamp(0.64rem, 12cqw, 0.8rem);
		font-weight: 800;
		color: var(--tp-paper);
	}
	.need,
	.pay {
		display: inline-flex;
		align-items: center;
		gap: 0.16rem;
	}
	.pay img {
		width: clamp(0.75rem, 14cqw, 0.95rem);
		height: clamp(0.75rem, 14cqw, 0.95rem);
		object-fit: contain;
	}
	@container (max-width: 112px) {
		.fx {
			display: none;
		}
	}
</style>
