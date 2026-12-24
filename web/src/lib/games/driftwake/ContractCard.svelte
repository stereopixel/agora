<!--
	A contract on the shared `GameCard`: its hazard dice on the type line, and in the box what it
	needs and pays. On the
	Dispatch the needs are chips; `flown` (the contract the table is on) draws each as a row of pips
	that fill as cards are played.
-->
<script lang="ts">
	import type { RunView } from '#lib/engine/driftwake.js';
	import GameCard from '#lib/design/GameCard.svelte';
	import { useArt } from '#lib/skins/art.js';
	import Glyph from './Glyph.svelte';
	import HazardDie from './HazardDie.svelte';
	import { CONTRACT_KIND_NAME, REQS, REQ_COLOR, REQ_NAME, contract } from './data.js';
	import { contractHelp } from './explain.js';
	import { paint } from './paint.js';

	interface Props {
		id: number;
		on?: boolean;
		flown?: boolean;
		run?: RunView | null;
		onclick?: () => void;
	}
	let { id, on = false, flown = false, run = null, onclick }: Props = $props();
	const art = useArt('driftwake');
	const c = $derived(contract(id));
	const pays = $derived(
		(
			[
				['Prestige', c.prestige, paint.prestige(art())],
				['Credits', c.credits, paint.credits(art())],
				['bonus cards', c.bonus, paint.bonus(art())]
			] as const
		).filter(([, n]) => n)
	);
	const left = (i: number) => (run ? Math.max(0, run.left[i]) : c.need[i]);
</script>

{#snippet rules()}
	<span class="needs" class:flown>
		{#each REQS as r, i (r)}
			{#if c.need[i] > 0}
				{#if flown}
					<span class="row" class:met={run && !left(i)} data-need={r} style:--tone={REQ_COLOR[r]}>
						<i><Glyph name={r} size={20} /></i>
						<span class="what">
							<small>{REQ_NAME[r]}</small>
							<span class="pips">
								{#each { length: c.need[i] } as _, k (k)}<u class:full={k < c.need[i] - left(i)}
									></u>{/each}
							</span>
						</span>
						<b class="num">{run ? `${c.need[i] - left(i)}/${c.need[i]}` : c.need[i]}</b>
					</span>
				{:else}
					<span class="need" title="{c.need[i]} {REQ_NAME[r]}" style:--tone={REQ_COLOR[r]}>
						<Glyph name={r} size={18} /><b class="num">{c.need[i]}</b>
					</span>
				{/if}
			{/if}
		{/each}
	</span>
	<span class="pay">
		<small>Pays</small>
		{#each pays as [label, n, src] (label)}<span title="{n} {label}" data-pays={label}>
				<img {src} alt={label} /><b class="num">{n}</b>
			</span>{/each}
	</span>
{/snippet}
{#snippet dice()}
	<span class="dice" title="{c.dice} hazard dice">
		{#each { length: c.dice } as _, k (k)}<HazardDie face={0} rolling size={18} />{:else}<small>
				No dice
			</small>{/each}
	</span>
{/snippet}

<GameCard
	fill
	art={paint.contract(c.kind, art())}
	pos="50% 50%"
	name={c.name}
	kind={CONTRACT_KIND_NAME[c.kind]}
	side={dice}
	{rules}
	tone="var(--dw-thruster)"
	label={contractHelp(id)}
	{on}
	{onclick}
/>

<style>
	small {
		font-size: 0.74rem;
	}
	.needs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.need {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.4rem;
		/* darkened, so the number on it reads */
		background: color-mix(in srgb, var(--tone) 66%, var(--dw-space));
		padding: 0.1rem 0.45rem 0.1rem 0.3rem;
		font-size: 1.05rem;
	}
	.dice,
	.pay,
	.pay span {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	.pay {
		gap: 0.6rem;
		border-top: 1px solid color-mix(in srgb, var(--card-ink) 30%, transparent);
		padding-top: 0.25rem;
	}
	.pay small {
		margin-right: auto;
	}
	.pay img {
		width: 1.35rem;
		height: 1.35rem;
		object-fit: contain;
	}
	.pay b {
		font-size: 1.1rem;
	}
	.flown {
		display: grid;
		gap: 0.5rem;
	}
	.row {
		display: grid;
		grid-template-columns: 2.1rem 1fr auto;
		align-items: center;
		gap: 0.5rem;
	}
	.row i {
		display: grid;
		width: 2.1rem;
		height: 2.1rem;
		place-items: center;
		border-radius: 0.45rem;
		background: var(--tone);
	}
	.what {
		display: grid;
		gap: 0.1rem;
		line-height: 1.1;
	}
	.row b {
		font-size: 1.1rem;
	}
	.met b {
		color: var(--dw-prestige);
	}
	.pips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem;
	}
	u {
		width: 0.95rem;
		height: 0.95rem;
		border: 2px solid var(--tone);
		border-radius: 0.25rem;
		transition: background 300ms ease;
	}
	u.full {
		background: var(--tone);
	}
	@container card (max-width: 12rem) {
		.pay small {
			display: none;
		}
	}
	@container scene (max-width: 44rem) {
		.flown {
			grid-template-columns: 1fr 1fr;
			gap: 0.35rem 0.8rem;
		}
		.flown .row {
			grid-template-columns: 1.6rem 1fr auto;
			gap: 0.35rem;
		}
		.flown .row i {
			width: 1.6rem;
			height: 1.6rem;
		}
		.flown .what small {
			display: none;
		}
	}
</style>
