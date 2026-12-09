<!--
	The Monastery board in a sheet: the Turn Track (what the Moon gives each evening), the 22
	spaces of the track with their bonuses and every seat's marker, and what Nobles cost. The
	track is a ring: a marker passing space 22 starts again at 0.
-->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { PublicView } from '#lib/engine/taproom.js';
	import { RULES, TURN_TRACK, bonusText } from './data.js';

	interface Props {
		pub: PublicView;
		name: (seat: number) => string;
	}
	let { pub, name }: Props = $props();
	const spaces = $derived(Array.from({ length: RULES.monasteryLast + 1 }, (_, i) => i));
	const at = (n: number) => pub.players.flatMap((p, s) => (p.monastery === n ? [s] : []));
</script>

<section aria-label="Turn Track">
	<h3>Turn Track</h3>
	<ol class="turns">
		{#each TURN_TRACK as t (t.turn)}
			<li class:now={t.turn === pub.turn} class:past={t.turn < pub.turn}>
				<b>{t.turn}</b><span>{t.text}</span>
			</li>
		{/each}
	</ol>
</section>

<section aria-label="Monastery Track">
	<h3>Monastery Track</h3>
	<ol class="track">
		{#each spaces as n (n)}
			{@const b = RULES.monastery[n]}
			<li class:bonus={b.type !== 'none'}>
				<b>{n}</b>
				{#if b.type !== 'none'}<span>{bonusText(b)}</span>{/if}
				<span class="marks">
					{#each at(n) as s (s)}<SeatMark seat={s} size={14} />{/each}
				</span>
				<span class="sr-only">{at(n).map(name).join(', ')}</span>
			</li>
		{/each}
	</ol>
	<p class="note">A marker that passes a space takes its bonus. Past 22 it starts again at 0.</p>
</section>

<section aria-label="Nobles">
	<h3>Nobles</h3>
	<p class="note">
		{RULES.nobleCosts.map((c, i) => `${i + 1} for ${c} Beer`).join(', ')}. Any time on your turn.
	</p>
</section>

<style>
	h3 {
		margin: 1rem 0 0.4rem;
		font-size: 0.9rem;
		font-weight: 700;
	}
	h3:first-child {
		margin-top: 0;
	}
	ol {
		display: grid;
		gap: 0.3rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.turns {
		grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
	}
	.track {
		grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
	}
	li {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		border: 1px solid var(--line);
		border-radius: 0.6rem;
		background: var(--surface-2);
		padding: 0.3rem 0.5rem;
		font-size: 0.8rem;
	}
	.bonus {
		background: var(--surface);
		border-color: var(--line-strong);
	}
	.now {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.past {
		opacity: 0.6;
	}
	.marks {
		display: flex;
		gap: 0.15rem;
		min-height: 14px;
	}
	.note {
		margin: 0.4rem 0 0;
		font-size: 0.8rem;
		color: var(--ink-soft);
	}
</style>
