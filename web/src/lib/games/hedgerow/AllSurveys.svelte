<!-- The four round goals in full: what each counts, what it pays, and how everyone stands. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import { RULES } from './data.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { worth } from './survey.js';
	import { asks } from './text.js';

	let { pub, name }: { pub: PublicView; name: (seat: number) => string } = $props();
	const most = $derived(pub.cfg.surveys === 'most');
	const who = (s: number) => (s < pub.players.length ? name(s) : 'The Twitcher');
</script>

<p class="how">
	{most
		? 'At the end of its round, a goal pays whoever has most, then the next two. Players level share the places.'
		: 'At the end of its round, a goal pays a point for each one you have, up to 5.'}
</p>
<div class="all">
	{#each pub.surveys as s, i (i)}
		<section class:now={i + 1 === pub.round && !s.points}>
			<h3>Round {i + 1} <small>{s.points ? 'counted' : ''}</small></h3>
			<p class="asks"><Says says={asks(RULES.surveys[s.survey])} /></p>
			{#if most}
				<p class="pays num">{RULES.places[i].filter((n) => n > 0).join(' · ')} points</p>
			{/if}
			<ul>
				{#each s.counts as n, seat (seat)}
					<li>
						{#if seat < pub.players.length}<SeatMark {seat} />{:else}<Sign of="span" />{/if}
						<span class="truncate">{who(seat)}</span>
						<b class="num">{n}</b>
						<span class="num worth">+{worth(s, i, seat, most)}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.how {
		margin-bottom: 0.8rem;
		font-size: 0.95rem;
	}
	.all {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: 0.7rem;
	}
	section {
		border: 2px solid var(--line);
		border-radius: 0.8rem;
		padding: 0.6rem 0.8rem;
	}
	.now {
		border-color: var(--accent);
	}
	h3 {
		font: 800 1.05rem/1.2 var(--font-brand);
	}
	small {
		font: 600 0.8125rem/1 var(--font-sans);
		color: var(--ink-soft);
	}
	.asks {
		font-weight: 650;
	}
	.pays {
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	li {
		display: grid;
		grid-template-columns: 1.4rem minmax(0, 1fr) auto 2.2rem;
		align-items: center;
		gap: 0.4rem;
		padding: 0.15rem 0;
		font-size: 0.95rem;
	}
	.worth {
		color: var(--ink-soft);
		text-align: right;
	}
</style>
