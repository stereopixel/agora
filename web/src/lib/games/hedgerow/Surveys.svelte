<!-- The four surveys, one a round: what each counts, how many you have and what that is worth now.
     Tapping them opens everyone's. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { RULES } from './data.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { worth } from './survey.js';
	import { asks } from './text.js';

	interface Props {
		pub: PublicView;
		me: number;
		onopen: () => void;
	}
	let { pub, me, onopen }: Props = $props();
	const most = $derived(pub.cfg.surveys === 'most');
</script>

<button
	class="surveys"
	onclick={onopen}
	data-tut="surveys"
	aria-label="Surveys: see how everyone stands"
>
	{#each pub.surveys as s, i (i)}
		<span
			class="line"
			class:now={i + 1 === pub.round && !s.points}
			class:done={!!s.points}
			data-survey={i}
		>
			<b class="round num">{i + 1}</b>
			<span class="asks"><Says says={asks(RULES.surveys[s.survey])} /></span>
			<span class="mine num" title="You have {s.counts[me]}">
				<b>{s.counts[me]}</b>
				<small>+{worth(s, i, me, most)}<Sign of="point" size={1} /></small>
			</span>
		</span>
	{/each}
</button>

<style>
	.surveys {
		display: grid;
		min-width: 0;
		min-height: 0;
		container-type: inline-size;
		grid-auto-rows: minmax(min-content, 1fr);
		overflow: hidden;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		color: var(--hg-ink);
		text-align: left;
	}
	.line {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.3rem;
		padding: 0 0.35rem;
	}
	.line + .line {
		border-top: 1px solid color-mix(in srgb, var(--hg-ink) 25%, transparent);
	}
	.round {
		font-size: 0.8125rem;
	}
	.now {
		background: var(--hg-now);
	}
	.done {
		opacity: 0.75;
	}
	.asks {
		font-size: clamp(0.75rem, 0.85vw, 0.875rem);
		font-weight: 600;
		line-height: 1.1;
	}
	.mine {
		display: grid;
		justify-items: end;
		line-height: 1.05;
	}
	/* a tablet: one line for the figures, so three for the words still fit */
	@container (max-width: 7.6rem) {
		.line {
			gap: 0.2rem;
			padding-inline: 0.2rem;
		}
		.asks {
			font-size: 0.6875rem;
			line-height: 1;
		}
	}
	@container (min-width: 8.6rem) {
		.mine {
			display: flex;
			align-items: baseline;
			gap: 0.35rem;
		}
	}
	.mine b {
		font-size: 0.95rem;
	}
	.mine small {
		display: inline-flex;
		align-items: center;
		font-size: 0.75rem;
		font-weight: 650;
	}
</style>
