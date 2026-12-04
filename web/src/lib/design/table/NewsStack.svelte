<!--
	The updates you chose to keep until you've read them (`games/news.svelte.ts`): the oldest
	unread one, who got and gave what, how many wait behind it, OK and Clear all. It sits in a
	slot of one height, empty or not, in the free space of a board's background, so the board is
	fitted around it and nothing moves as entries come and go. Nobody waits on it, and it never
	takes the focus.
-->
<script lang="ts">
	import SeatMark from '../SeatMark.svelte';
	import type { News } from '#lib/games/news.svelte.js';

	let { news }: { news: News } = $props();
	const items = $derived(news.log.items);
	const first = $derived(items[0]);
	const sign = (n: number, text?: string) => (n > 0 ? '+' : '−') + (text ?? Math.abs(n));
</script>

<div class="news" class:empty={!first}>
	<div class="text" aria-live="polite">
		{#if first}
			{#key first.id}
				<p class="title">{first.title}</p>
				{#if first.note}<p class="note">{first.note}</p>{/if}
				{#if first.lines.length}
					<ul class="lines">
						{#each first.lines as l (l.seat)}
							<li>
								<SeatMark seat={l.seat} size={10} />
								<span class="who">{l.who}</span>
								{#each l.parts as p, i (i)}
									<span class="part" class:loss={p.n < 0} style="--c: {p.color}">
										<span class="tabular-nums" aria-hidden="true">{sign(p.n, p.text)}</span>
										<span class="glyph" class:card={p.card} aria-hidden="true">
											{#if p.icon}<svg viewBox="0 0 24 24"><path d={p.icon} /></svg>{/if}
										</span>
										<span class="sr-only">{sign(p.n, p.text)} {p.label}</span>
									</span>
								{/each}
							</li>
						{/each}
					</ul>
				{/if}
			{/key}
		{/if}
	</div>
	{#if first}
		<div class="side">
			<button class="btn-primary ok" onclick={() => news.ok()}>OK</button>
			{#if items.length > 1}
				<button class="btn-ghost all" onclick={() => news.clear()}>
					Clear all {items.length + news.log.earlier}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.news {
		display: flex;
		width: 100%;
		height: 6.75rem;
		gap: 0.5rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 1rem;
		background: var(--surface);
		padding: 0.4rem 0.4rem 0.4rem 0.8rem;
		color: var(--ink);
		box-shadow: var(--shadow-float);
	}
	/* the slot keeps its room with nothing to read */
	.news.empty {
		visibility: hidden;
	}
	.text {
		min-width: 0;
		flex: 1;
		align-self: center;
		max-height: 100%;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.title {
		font-size: 0.85rem;
		font-weight: 650;
		line-height: 1.2;
	}
	.note {
		font-size: 0.75rem;
		color: var(--ink-soft);
	}
	.lines {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.75rem;
		margin-top: 0.3rem;
		font-size: 0.8rem;
	}
	li,
	.part {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
	.who {
		max-width: 7rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.part {
		font-weight: 700;
	}
	.part.loss {
		color: var(--danger);
	}
	.glyph {
		display: grid;
		width: 1.15rem;
		height: 1.15rem;
		place-items: center;
		border-radius: 999px;
		background: var(--c);
	}
	.glyph.card {
		width: 0.85rem;
		border-radius: 0.2rem;
	}
	.glyph svg {
		width: 0.8rem;
		height: 0.8rem;
		fill: none;
		stroke: white;
		stroke-width: 2.6;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.side {
		display: flex;
		flex: none;
		flex-direction: column;
		justify-content: center;
		gap: 0.25rem;
	}
	.side button {
		min-width: 5.5rem;
		min-height: 2.75rem;
	}
	.all {
		font-size: 0.75rem;
	}
</style>
