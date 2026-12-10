<!--
	Marchwall's scoring card (M16 `FlipCard`), opened from the header. Play: the turn, its step lit
	as in the turn bar, and what each feature scores. Learn: how it plays, fields, and every tile with
	how many there are. The full rules are in HowToPlay.
-->
<script lang="ts">
	import FlipCard from '#lib/design/FlipCard.svelte';
	import type { TrackPhase } from '#lib/design/table/PhaseTrack.svelte';
	import { LAYOUTS } from '#lib/engine/marchwall.js';
	import { tileRender } from './geometry.js';
	import { ART } from './px.js';

	interface Props {
		/** Where the turn is (`turnTrack`); empty outside play. */
		track?: TrackPhase[];
	}
	let { track = [] }: Props = $props();
	const WHAT = [
		'Every side must match what it touches: road to road, town to town, field to field. Turn it as you like.',
		'Onto the tile you just placed: a town, road, priory or field with no follower anywhere along it yet. Or keep them home.',
		'Whatever your tile finished scores now, and its followers come home.'
	];
	const POINTS = [
		['Town', '2 a tile, +2 a banner', '1 a tile, +1 a banner'],
		['Road', '1 a tile', '1 a tile'],
		['Priory', '9', '1 + each tile round it'],
		['Field', 'never', '3 per finished town it touches']
	];
	const total = LAYOUTS.reduce((n, t) => n + t.copies, 0);
	const tiles = LAYOUTS.map((t, i) => ({ id: tileRender(i, 0), copies: t.copies, name: t.id }));
</script>

{#snippet thumb(id: string, size: string)}
	<span class="thumb" style:--s={size}>
		<img src={ART.href(id)} alt="" class="pixelated" />
		<img src={ART.href(`${id}-up`)} alt="" class="pixelated" />
	</span>
{/snippet}

<FlipCard
	title="Marchwall"
	subtitle="Lay a tile, send a follower, score what you finish"
	cloth="var(--mw-cloth)"
>
	{#snippet crest()}{@render thumb('tile-town-four-banner-0', '4.25rem')}{/snippet}
	{#snippet front()}
		<div class="face">
			<section>
				<h3>Your turn</h3>
				<ol class="steps">
					{#each WHAT as text, i (i)}
						{@const step = track[i]}
						<li class:now={step?.state === 'now'} class:done={step?.state === 'done'}>
							<b>{i + 1} {step?.label ?? ['Place a tile', 'Send a follower', 'Score'][i]}</b>
							{#if step?.state === 'now'}<span class="tag">now</span>{/if}
							<p>{text}</p>
						</li>
					{/each}
				</ol>
			</section>
			<section>
				<h3>Points</h3>
				<table>
					<thead>
						<tr><th></th><th>Finished</th><th>At the end</th></tr>
					</thead>
					<tbody>
						{#each POINTS as [what, done, end] (what)}
							<tr><th>{what}</th><td>{done}</td><td>{end}</td></tr>
						{/each}
					</tbody>
				</table>
				<p class="soft">
					Most followers on a feature take all its points; a tie, everyone tied does.
				</p>
			</section>
		</div>
	{/snippet}
	{#snippet back()}
		<div class="face">
			<section>
				<h3>How it plays</h3>
				<p>
					Together you grow the land, one tile a turn. Claim towns, roads, priories and fields with
					your 7 followers; a follower comes home when what it claimed is finished. Big towns score
					most, but only once walled in. Two claims joined into one feature are shared: the most
					followers take it.
				</p>
				<h3 class="mt-3">Fields (Farmers)</h3>
				<p>
					A follower laid down in a field stays all game. At the end, each field scores 3 for every
					finished town it touches.
				</p>
			</section>
			<section>
				<h3>The {total} tiles</h3>
				<ul class="tiles">
					{#each tiles as t (t.id)}
						<li title={t.name.replaceAll('-', ' ')}>
							{@render thumb(t.id, '3.5rem')}<span>×{t.copies}</span>
						</li>
					{/each}
				</ul>
			</section>
		</div>
	{/snippet}
</FlipCard>

<style>
	.face {
		display: grid;
		gap: 1rem;
		font-size: 0.9375rem;
		line-height: 1.4;
		container-type: inline-size;
	}
	@container (min-width: 40rem) {
		.face {
			grid-template-columns: 1fr 1fr;
		}
	}
	h3 {
		margin-bottom: 0.35rem;
		font-family: var(--font-pixel);
		font-size: 1.15rem;
		font-weight: 600;
	}
	.steps {
		display: grid;
		gap: 0.5rem;
	}
	.steps li {
		border-left: 3px solid var(--paper-line);
		padding-left: 0.6rem;
	}
	.steps li.now {
		border-color: var(--on-paper-hot);
	}
	.steps li.done b {
		color: var(--on-paper-good);
	}
	.tag {
		margin-left: 0.35rem;
		border-radius: 3px;
		background: var(--on-paper-hot);
		padding: 0 0.35rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--paper);
	}
	.steps p,
	.soft {
		color: var(--on-paper-soft);
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		padding: 0.25rem 0.4rem 0.25rem 0;
		text-align: left;
		vertical-align: top;
	}
	thead th {
		font-size: 0.8rem;
		color: var(--on-paper-soft);
	}
	tbody tr {
		border-top: 1px dashed var(--paper-line);
	}
	.soft {
		margin-top: 0.4rem;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr));
		gap: 0.4rem;
	}
	.tiles li {
		display: grid;
		justify-items: center;
		font-weight: 700;
	}
	/* the tile's ground square: the bottom two thirds of its picture */
	.thumb {
		display: block;
		width: var(--s);
		height: var(--s);
		overflow: hidden;
		border: 2px solid var(--plate-edge);
		border-radius: 4px;
		position: relative;
	}
	.thumb img {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
		max-width: none;
	}
</style>
