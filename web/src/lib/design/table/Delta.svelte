<!--
	A player's hand just changed: "+3" or "−1" popping on their mat, then fading. With `parts` it
	says what: one pill per thing ("+2" and the good's glyph in its colour, or a card), so the table
	can see who got what. Keyed by `id`, so a new change restarts it; `delay` and `hold` (ms) let the
	caller stagger it and keep it up. The parts are one line tall and sit in flow: the mat gives them
	a line of their own (`OpponentMat` swaps out its "what they did" line for them), so they never
	cover a number. Decoration: the log says what happened.
-->
<script lang="ts" module>
	/** Some of one thing: a good's glyph in its colour, or a card (`card`) of a colour. */
	export interface DeltaPart {
		n: number;
		/** A colour (a CSS value). */
		color: string;
		/** A stroked glyph on a 24-unit grid. */
		icon?: string;
		card?: boolean;
		label: string;
		/** The amount in words where a bare count reads badly (money): "40k". */
		text?: string;
	}
	export interface DeltaPulse {
		id: number;
		delta: number;
		parts?: DeltaPart[];
		delay?: number;
		hold?: number;
	}
</script>

<script lang="ts">
	interface Props {
		pulse: DeltaPulse | null | undefined;
		/** At most this many parts, then "+n" (small spaces). */
		max?: number;
		class?: string;
	}
	let { pulse, max = 4, class: klass = '' }: Props = $props();
	const sign = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n);
</script>

{#if pulse}
	{#key pulse.id}
		{@const style = `--delay: ${pulse.delay ?? 0}ms; --hold: ${pulse.hold ?? 2200}ms`}
		{#if pulse.parts?.length}
			<span class="parts {klass}" {style} aria-hidden="true">
				{#each pulse.parts.slice(0, max) as p, i (i)}
					<span class="part" class:loss={p.n < 0} style="--c: {p.color}">
						<span class="tabular-nums">{sign(p.n)}</span>
						<span class="glyph" class:card={p.card}>
							{#if p.icon}
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<path d={p.icon} />
								</svg>
							{/if}
						</span>
						<span class="sr-only">{sign(p.n)} {p.label}</span>
					</span>
				{/each}
				{#if pulse.parts.length > max}
					<span class="part more">+{pulse.parts.length - max}</span>
				{/if}
			</span>
		{:else}
			<span class="delta {klass}" class:loss={pulse.delta < 0} {style} aria-hidden="true">
				{sign(pulse.delta)}
			</span>
		{/if}
	{/key}
{/if}

<style>
	.delta,
	.part {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		pointer-events: none;
	}
	.delta {
		min-width: 1.5rem;
		height: 1.3rem;
		padding-inline: 0.35rem;
		font-size: 0.72rem;
		box-shadow: var(--shadow-float);
		animation: pop var(--hold) ease-out var(--delay) both;
	}
	.loss {
		background: var(--danger);
		color: var(--danger-ink);
	}
	/* one line, in flow: whatever doesn't fit is cut, never wrapped onto the next row */
	.parts {
		display: flex;
		min-width: 0;
		flex-wrap: nowrap;
		gap: 0.2rem;
		overflow: hidden;
		pointer-events: none;
	}
	.part {
		height: 1rem;
		flex: none;
		gap: 0.15rem;
		padding-inline: 0.3rem 0.1rem;
		font-size: 0.65rem;
		line-height: 1;
		animation: pop var(--hold) ease-out var(--delay) both;
	}
	.part:nth-child(2) {
		animation-delay: calc(var(--delay) + 90ms);
	}
	.part:nth-child(3) {
		animation-delay: calc(var(--delay) + 180ms);
	}
	.part:nth-child(n + 4) {
		animation-delay: calc(var(--delay) + 270ms);
	}
	.part.more {
		padding-inline: 0.3rem;
	}
	.glyph {
		display: grid;
		width: 0.8rem;
		height: 0.8rem;
		place-items: center;
		border-radius: 999px;
		background: var(--c);
		box-shadow: 0 0 0 1px var(--surface);
	}
	.glyph.card {
		width: 0.6rem;
		height: 0.8rem;
		border-radius: 0.15rem;
	}
	.glyph svg {
		width: 0.58rem;
		height: 0.58rem;
		fill: none;
		stroke: white;
		stroke-width: 2.6;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	@keyframes pop {
		0% {
			opacity: 0;
			transform: scale(0.6);
		}
		6% {
			opacity: 1;
			transform: scale(1.1);
		}
		11% {
			transform: scale(1);
		}
		90% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.delta,
		.part {
			animation: none;
		}
	}
</style>
