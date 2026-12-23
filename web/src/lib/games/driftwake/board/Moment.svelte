<!--
	What the board shows while a step is told: the hazard dice thrown by everyone who carries some,
	the contract's result, or an objective claimed. Over the scene; it takes no taps.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import ThrownDice from '#lib/design/motion/ThrownDice.svelte';
	import { litStyle } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import { RULES, contract } from '../data.js';
	import ContractCard from '../ContractCard.svelte';
	import { paint } from '../paint.js';
	import { LANDS, hazardOf, type Scene } from '../story.js';

	interface Props {
		scene: Scene;
		pace: number;
		who: (seat: number) => string;
	}
	let { scene, pace, who }: Props = $props();
	const art = useArt('driftwake');
	/** The rolled face first, then the die's others. */
	const sides = (f: number) => {
		const rest = [...RULES.dieFaces];
		rest.splice(rest.indexOf(f), 1);
		return [f, ...rest];
	};
</script>

{#if scene.kind === 'roll'}
	<ThrownDice
		throws={scene.rolls.map((r) => ({
			seat: r.seat,
			who: who(r.seat),
			total: hazardOf(r.dice),
			hot: hazardOf(r.dice) > 0,
			dice: r.dice.map((f) => ({
				sides: sides(f),
				colour: '--dw-hazard',
				pip: '--dw-hazard-ink'
			}))
		}))}
		lands={LANDS}
		ms={scene.ms}
		{pace}
		to={[`[data-lane="${scene.rolls[0].seat}"] .risk`, '[data-region="board"]']}
	/>
{:else if scene.kind === 'result'}
	{@const c = contract(scene.contract)}
	<div class="moment" aria-hidden="true" {@attach paced}>
		<div class="flown" class:bad={!scene.success}>
			<div class="contract"><ContractCard id={scene.contract} /></div>
			<span class="stamp">{scene.success ? 'Done' : 'Failed'}</span>
			{#if scene.success}
				<span class="pay">
					{#each [[c.prestige, paint.prestige(art())], [c.credits, paint.credits(art())], [c.bonus, paint.bonus(art())]] as [n, src], k (k)}
						{#if n}<span style:--k={k}><img src={String(src)} alt="" />+{n}</span>{/if}
					{/each}
				</span>
			{/if}
		</div>
	</div>
{:else}
	{@const o = RULES.objectives[scene.objective]}
	<div class="moment" aria-hidden="true" {@attach paced}>
		<div class="goal" style={litStyle(scene.seat)} data-claimed>
			<span class="by pop-tag">{who(scene.seat)}</span>
			<img class="medal" src={paint.objective(art())} alt="" />
			<div class="what pop-sheet">
				<b>{o.name}</b>
				<span>{o.text}</span>
				<span class="won"><img src={paint.prestige(art())} alt="" />+1 Prestige</span>
			</div>
		</div>
	</div>
{/if}

<style>
	.moment {
		position: absolute;
		z-index: 9;
		inset: 0;
		container-type: size;
		display: grid;
		place-items: center;
		background: radial-gradient(
			color-mix(in srgb, var(--dw-space) 82%, transparent),
			color-mix(in srgb, var(--dw-space) 55%, transparent)
		);
		pointer-events: none;
	}
	/* the contract itself, as large as the board lets it, stamped like a form */
	.flown {
		position: relative;
		width: min(16rem, 62cqw, calc((100cqh - 4.5rem) * 0.7));
		animation: lift 0.42s cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}
	.contract {
		aspect-ratio: 5 / 7;
	}
	.bad .contract {
		animation: spoil 0.3s ease-out 0.5s both;
	}
	.stamp {
		--c: var(--good);
		position: absolute;
		top: 27%;
		left: 50%;
		border: 0.28rem solid var(--surface);
		border-radius: 0.5rem;
		background: var(--c);
		padding: 0.1rem 1.1rem;
		color: var(--surface);
		font: 800 clamp(1.6rem, 7cqw, 2.3rem)/1.2 var(--font-brand);
		letter-spacing: 0.02em;
		text-transform: uppercase;
		box-shadow: 0 6px 18px color-mix(in srgb, var(--shadow-ink) 60%, transparent);
		transform: translateX(-50%) rotate(-9deg);
		animation: stamp 0.26s cubic-bezier(0.4, 0, 0.3, 1) 0.5s both;
	}
	.bad .stamp {
		--c: var(--danger);
	}
	.pay {
		display: flex;
		justify-content: center;
		gap: 0.8rem;
		margin: 0.6rem -2rem 0;
		color: var(--dw-band-ink);
		font: 800 clamp(1.15rem, 5cqw, 1.5rem)/1 var(--font-brand);
	}
	.pay span {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		animation: lift 0.35s cubic-bezier(0.3, 1.5, 0.5, 1) calc(0.8s + var(--k) * 0.14s) both;
	}
	.pay img {
		width: 2.4rem;
		height: 2.4rem;
		object-fit: contain;
	}
	.goal {
		display: grid;
		width: min(20rem, 84cqw);
		justify-items: center;
		animation: lift 0.42s cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}
	.by {
		padding: 0.15rem 1rem;
		font-size: 1.05rem;
	}
	.medal {
		z-index: 1;
		width: min(8rem, 34cqh);
		margin: 0.3rem 0 -1.6rem;
		animation: turn 0.6s cubic-bezier(0.3, 1.4, 0.5, 1) 0.15s both;
	}
	.what {
		display: grid;
		width: 100%;
		justify-items: center;
		gap: 0.25rem;
		padding: 1.9rem 1.2rem 0.9rem;
		text-align: center;
	}
	.what b {
		font: 800 1.6rem/1.15 var(--font-brand);
	}
	.won {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin-top: 0.3rem;
		font: 800 1.15rem/1 var(--font-brand);
	}
	.won img {
		width: 1.9rem;
	}
	@keyframes lift {
		from {
			opacity: 0;
			transform: translateY(1.4rem) scale(0.75);
		}
	}
	@keyframes stamp {
		from {
			opacity: 0;
			transform: translateX(-50%) rotate(-9deg) scale(2.4);
		}
	}
	@keyframes spoil {
		to {
			filter: grayscale(0.9) brightness(0.75);
		}
	}
	@keyframes turn {
		from {
			opacity: 0;
			transform: rotateY(180deg) scale(0.5);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.moment :global(*) {
			animation-duration: 1ms !important;
			animation-delay: 0ms !important;
		}
	}
</style>
