<!--
	A question with several answers, over the foot of the scene it is about: each answer is the card
	or part itself where there is one. Turning it down, and the confirm, are in the bar.
-->
<script lang="ts">
	import type { Action } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import CardFace from '../CardFace.svelte';
	import ShipPartCard from '../ShipPartCard.svelte';
	import { RULES } from '../data.js';
	import { paint } from '../paint.js';
	import type { Choice, ChooserState } from '../table.types.js';

	interface Props {
		q: ChooserState;
		busy: boolean;
		/** Beside the contract, which says what is still needed, rather than over it. */
		beside?: boolean;
		picked: Action | null;
		onpick: (a: Action) => void;
	}
	let { q, busy, beside = false, picked, onpick }: Props = $props();
	const art = useArt('driftwake');
	const tut = (a: Action): string => {
		if (a.type === 'keepObjectives') return `choice-drop-${a.drop}`;
		if (a.type === 'play') return `choice-play-${a.how.alt ? 'alt' : 'main'}`;
		return `choice-${a.type}`;
	};
	const pictured = (c: Choice) => c.face !== undefined || c.part !== undefined;
</script>

<section class="question" class:beside aria-label={q.title} data-tut="chooser">
	<header>
		<h3>{q.title}</h3>
		{#if q.sub}<p>{q.sub}</p>{/if}
	</header>
	<ul class:faces={q.choices.some(pictured)}>
		{#each q.choices as c, i (i)}
			<li>
				<button
					type="button"
					class:on={picked === c.action}
					aria-pressed={picked === c.action}
					data-tut={tut(c.action)}
					disabled={busy}
					onclick={() => onpick(c.action)}
				>
					{#if c.face !== undefined}<span class="face"><CardFace face={c.face} /></span>
					{:else if c.part !== undefined}<span class="face"><ShipPartCard id={c.part} shop /></span>
					{:else if c.objective !== undefined}
						<span class="goal">
							<img src={paint.objective(art())} alt="" />
							<span>
								<b>{RULES.objectives[c.objective].name}</b>{RULES.objectives[c.objective].text}
							</span>
						</span>
					{/if}
					<span class="does">{c.label}</span>
					{#if c.note}<small>{c.note}</small>{/if}
					<ActMark still={picked === c.action} />
				</button>
			</li>
		{/each}
	</ul>
</section>

<style>
	.question {
		position: absolute;
		z-index: 6;
		right: 0.6rem;
		bottom: 0.6rem;
		left: 0.6rem;
		max-height: calc(100% - 1.2rem);
		overflow-y: auto;
		border: 2px solid var(--ui-panel-line, var(--line-strong));
		border-radius: 0.7rem;
		background: var(--surface);
		padding: 0.7rem 0.8rem 0.8rem;
		color: var(--ink);
		box-shadow: 5px 5px 0 var(--shadow-ink);
	}
	.beside {
		left: 16.7rem;
	}
	header {
		margin-bottom: 0.6rem;
	}
	h3 {
		font-family: var(--font-brand);
		font-weight: 800;
		font-size: 1.1rem;
	}
	p,
	small {
		color: var(--ink-soft);
		font-size: 0.82rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.6rem;
	}
	.faces {
		grid-template-columns: repeat(auto-fill, minmax(7.6rem, 1fr));
	}
	button {
		position: relative;
		display: flex;
		width: 100%;
		height: 100%;
		min-height: 2.75rem;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: 0.6rem;
		background: var(--surface-2);
		padding: 0.55rem;
		text-align: left;
	}
	button:not(:disabled):hover {
		background: color-mix(in srgb, var(--accent) 12%, var(--surface-2));
	}
	.on {
		box-shadow: 0 0 0 3px var(--accent);
	}
	.face {
		height: 9rem;
	}
	.goal {
		display: flex;
		gap: 0.5rem;
		font-size: 0.85rem;
		line-height: 1.3;
	}
	.goal img {
		width: 2rem;
		height: 2rem;
		flex: none;
		object-fit: contain;
	}
	.goal b {
		display: block;
		font-size: 0.95rem;
	}
	.does {
		margin-top: auto;
		font-weight: 800;
		font-size: 0.9rem;
	}
	@container scene (max-width: 44rem) {
		.question {
			left: 0.6rem;
			padding: 0.5rem;
		}
		/* one row of cards, to swipe through */
		.faces {
			display: flex;
			overflow-x: auto;
			padding: 0.15rem;
		}
		.faces li {
			width: 7.8rem;
			flex: none;
		}
		ul {
			grid-template-columns: repeat(auto-fit, minmax(8.4rem, 1fr));
			gap: 0.4rem;
		}
		.does {
			font-size: 0.82rem;
			line-height: 1.15;
		}
		.goal {
			font-size: 0.78rem;
		}
		.face {
			height: 6.2rem;
		}
	}
</style>
