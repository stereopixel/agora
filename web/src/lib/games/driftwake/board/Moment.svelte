<!--
	What the board shows while a step is told: the hazard dice thrown by everyone who carries some,
	the contract's result, or an objective claimed. Over the scene; it takes no taps.
-->
<script lang="ts">
	import ThrownDice from '#lib/design/motion/ThrownDice.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import { RULES, contract, rewards } from '../data.js';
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
	<div class="moment" aria-hidden="true">
		<div class="card" class:bad={!scene.success}>
			<span class="pic" style:background-image="url({paint.contract(c.kind, art())})"></span>
			<b>{scene.success ? 'Contract done' : 'Contract failed'}</b>
			<span>{c.name}</span>
			<small>{scene.success ? `Pays ${rewards(c)}` : 'No pay'}</small>
		</div>
	</div>
{:else}
	{@const o = RULES.objectives[scene.objective]}
	<div class="moment" aria-hidden="true">
		<div class="card goal" style:--edge={seatVar(scene.seat)} data-claimed>
			<img src={paint.objective(art())} alt="" />
			<span class="by">{who(scene.seat)}</span>
			<b>{o.name}</b>
			<small>{o.text}</small>
			<span class="won"><img src={paint.prestige(art())} alt="" />+1 Prestige</span>
		</div>
	</div>
{/if}

<style>
	.moment {
		position: absolute;
		z-index: 9;
		inset: 0;
		display: grid;
		place-items: center;
		background: rgb(8 12 22 / 0.55);
		pointer-events: none;
	}
	.card {
		--edge: var(--good);
		display: grid;
		width: min(20rem, 84%);
		overflow: hidden;
		justify-items: center;
		border: 3px solid var(--edge);
		border-radius: 0.8rem;
		background: var(--surface);
		padding-bottom: 0.9rem;
		color: var(--ink);
		text-align: center;
		box-shadow: 7px 7px 0 var(--shadow-ink);
		animation: land 420ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}
	.bad {
		--edge: var(--danger);
	}
	.pic {
		width: 100%;
		height: 8rem;
		margin-bottom: 0.7rem;
		background-position: center;
		background-size: cover;
	}
	.bad .pic {
		filter: grayscale(0.9);
	}
	b {
		font-family: var(--font-brand);
		font-weight: 800;
		font-size: 1.6rem;
		line-height: 1.15;
	}
	small {
		padding: 0 1rem;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.goal {
		gap: 0.25rem;
		padding-top: 1rem;
	}
	.goal > img {
		width: 5rem;
		height: 5rem;
		object-fit: contain;
	}
	.by {
		border-radius: 0.4rem;
		background: var(--edge);
		padding: 0.1rem 0.6rem;
		color: var(--surface);
		font-weight: 800;
	}
	.won {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		margin-top: 0.5rem;
		font-weight: 800;
		font-size: 1.15rem;
	}
	.won img {
		width: 1.8rem;
	}
	@keyframes land {
		from {
			opacity: 0;
			scale: 1.5;
			rotate: -4deg;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			animation: none;
		}
	}
</style>
