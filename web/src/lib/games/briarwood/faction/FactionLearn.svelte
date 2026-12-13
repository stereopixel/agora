<!--
	The Learn face of a faction's card: how it plays and scores, its pieces and setup (`learn.ts`),
	and what the numbers on its mat mean. On paper: its own ink.
-->
<script lang="ts">
	import type { MatStat } from '#lib/design/table/mat.js';
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import type { Faction } from '#lib/engine/briarwood.js';
	import { ART } from '../px.js';
	import { LEARN } from './learn.js';

	let {
		faction,
		seat,
		goal,
		numbers
	}: { faction: Faction; seat: number; goal: string; numbers: MatStat[] } = $props();
	const learn = $derived(LEARN[faction]);
</script>

<div class="room">
	<div class="learn">
		<section class="span">
			<h3>How it plays</h3>
			{#if learn}
				{#each learn.play as line (line)}<p>{line}</p>{/each}
			{:else}
				<p>{goal}</p>
			{/if}
		</section>
		{#if learn}
			<section>
				<h3>How it scores</h3>
				<ul class="dots">
					{#each learn.scores as line (line)}<li>{line}</li>{/each}
				</ul>
			</section>
			<section>
				<h3>Setup</h3>
				<ol class="steps">
					{#each learn.setup as line (line)}<li>{line}</li>{/each}
				</ol>
			</section>
			<section class="span">
				<h3>In the box</h3>
				<ul class="pieces">
					{#each learn.pieces as piece (piece.label)}
						<li>
							{#if piece.art}<PixelSprite art={ART} id={piece.art} {seat} />{/if}
							<span><b class="num">{piece.count}</b> {piece.label}</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if numbers.length}
			<section class="span">
				<h3>The numbers on the mat</h3>
				<ul class="legend">
					{#each numbers as n (n.id)}
						<li>
							<span class="min-w-0 flex-1">
								{n.label}
								{#if n.explain}<span class="explain">{n.explain}</span>{/if}
							</span>
							<b class="num">{n.value}{n.max !== undefined ? `/${n.max}` : ''}</b>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

<style>
	.room {
		container-type: inline-size;
	}
	.learn {
		display: grid;
		gap: 0.9rem 1.4rem;
		font-size: 0.9375rem;
		line-height: 1.4;
	}
	@container (min-width: 40rem) {
		.learn {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.span {
			grid-column: 1 / -1;
		}
	}
	h3 {
		margin-bottom: 0.3rem;
		font-family: var(--font-display);
		font-size: 1.15rem;
		font-weight: 600;
	}
	p + p {
		margin-top: 0.35rem;
	}
	.dots {
		display: grid;
		gap: 0.25rem;
		padding-left: 1.1rem;
		list-style: disc;
	}
	.steps {
		display: grid;
		gap: 0.3rem;
		padding-left: 1.3rem;
		list-style: decimal;
	}
	.pieces {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.6rem 1.2rem;
	}
	.pieces li {
		display: flex;
		align-items: flex-end;
		gap: 0.4rem;
	}
	.legend {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
		gap: 0.3rem 1rem;
		font-size: 0.875rem;
	}
	.explain {
		display: block;
		color: var(--on-paper-soft);
		font-size: 0.8125rem;
	}
	.legend li {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		border-bottom: 1px dotted var(--paper-line);
	}
</style>
