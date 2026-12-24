<!-- The four round goals (the engine's surveys). This round's is open, with how everyone stands in it;
     the others are a line each: what they count, how many you have, what that is worth. A tap opens
     them all in full. -->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { RULES } from './data.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { worth } from './survey.js';
	import { asks } from './text.js';

	interface Props {
		pub: PublicView;
		me: number;
		wide?: boolean;
		onopen: () => void;
	}
	let { pub, me, wide = false, onopen }: Props = $props();
	const most = $derived(pub.cfg.surveys === 'most');
</script>

<button
	class="goals"
	class:wide
	onclick={onopen}
	data-tut="surveys"
	aria-label="Round goals: see how everyone stands"
>
	{#if wide}<span class="title">Round goals <small>all four</small></span>{/if}
	{#each pub.surveys as s, i (i)}
		{@const now = i + 1 === pub.round && !s.points}
		<span class="line" class:now class:done={!!s.points} data-survey={i}>
			<b class="round num">{i + 1}</b>
			<span class="asks"><Says says={asks(RULES.surveys[s.survey])} /></span>
			{#if now}
				<span class="all num">
					{#each s.counts as n, seat (seat)}
						<span class:me={seat === me}>
							{#if seat < pub.players.length}<SeatMark {seat} size={13} />{:else}<Sign
									of="span"
									size={1.1}
								/>{/if}
							<b>{n}</b><small>+{worth(s, i, seat, most)}</small>
						</span>
					{/each}
				</span>
			{:else}
				<span class="mine num" title="You have {s.counts[me]}">
					<b>{s.counts[me]}</b><small>+{worth(s, i, me, most)}<Sign of="point" size={1} /></small>
				</span>
			{/if}
		</span>
	{/each}
</button>

<style>
	.goals {
		display: flex;
		width: 100%;
		min-width: 0;
		min-height: 0;
		height: 100%;
		flex-direction: column;
		container-type: inline-size;
		overflow: hidden;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		color: var(--hg-ink);
		text-align: left;
	}
	.goals:hover .title small {
		text-decoration: underline;
	}
	.title {
		display: flex;
		height: 1.5rem;
		flex: none;
		align-items: center;
		justify-content: space-between;
		padding: 0.15rem 0.45rem 0;
		font: 800 0.875rem/1 var(--font-brand);
	}
	.title small {
		font: 650 0.8125rem/1 var(--font-sans);
	}
	.line {
		display: grid;
		min-height: 0;
		flex: 1 1 auto;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0 0.4rem;
		border-top: 1px solid color-mix(in srgb, var(--hg-ink) 25%, transparent);
		padding: 0 0.45rem;
	}
	.round,
	.asks {
		font-size: 0.8125rem;
	}
	.asks {
		font-weight: 650;
		line-height: 1.15;
	}
	.line:not(.now) .asks {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.now {
		flex-grow: 2;
		align-content: center;
		background: var(--hg-now);
	}
	.now .asks {
		grid-column: 2 / -1;
		font-weight: 750;
	}
	.done {
		opacity: 0.75;
	}
	.all {
		display: flex;
		grid-column: 1 / -1;
		justify-content: space-between;
		gap: 0.15rem;
	}
	.all > span {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		border-radius: 0.35rem;
		padding: 0 0.15rem;
		font-size: 0.875rem;
	}
	.all .me {
		background: var(--hg-paper);
	}
	.mine {
		display: flex;
		align-items: baseline;
		gap: 0.35rem;
		font-size: 0.875rem;
	}
	/* little room: how many each has; what that is worth is in the overlay */
	@container (max-width: 14rem) {
		.all > span:not(.me) small {
			display: none;
		}
	}
	small {
		display: inline-flex;
		align-items: center;
		font-size: 0.8125rem;
		font-weight: 650;
	}
</style>
