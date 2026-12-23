<!--
	How you pay for a route, a station or the rest of a tunnel: every way your cards allow, the one that
	keeps the most locomotives picked. A see-through panel over the map's edge, with its own button.
-->
<script lang="ts">
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import { cardsText, payText } from './data.js';
	import type { Way } from './pay.js';
	import TrainCard from './TrainCard.svelte';
	import type { Card } from '#lib/engine/mainline.js';

	interface Props {
		title: string;
		ways: readonly Way[];
		picked: Way | null;
		wide: boolean;
		busy: boolean;
		/** The panel's height in pixels (`MarginDock`). */
		height?: number;
		/** A tunnel: what digging it risks. */
		warn?: string | null;
		/** The button: "Build for 4 points". */
		label: string;
		/** What it is about on the map, to stay clear of. */
		beside?: string | null;
		onpick: (i: number) => void;
		onpay: () => void;
		onclose?: () => void;
	}
	let {
		title,
		ways,
		picked,
		wide,
		busy,
		height = $bindable(0),
		warn = null,
		label,
		beside,
		onpick,
		onpay,
		onclose
	}: Props = $props();
	const stacks = (w: Way): { colour: Card; n: number }[] => {
		const colour = w.faces.find((c) => c !== null) ?? null;
		const own = w.faces.length - w.locos;
		return [
			...(own ? [{ colour, n: own }] : []),
			...(w.locos ? [{ colour: null, n: w.locos }] : [])
		];
	};
</script>

<MarginDock
	bind:height
	label={title}
	{wide}
	{beside}
	{onclose}
	tut="pay"
	foot={wide ? pay : undefined}
>
	{#snippet head()}<b class="title">{title}</b>{/snippet}
	{#if warn}
		<div class="warn" role="note">
			<b>A tunnel can cost more</b>
			<p>{warn}</p>
			<p>If you can’t pay, your cards come back and your turn ends.</p>
		</div>
	{/if}
	<div class:line={!wide}>
		<ul class:small={!wide} role="radiogroup" aria-label="Pay with">
			{#each ways as w, i (i)}
				<li>
					<button
						role="radio"
						aria-checked={w === picked}
						aria-label={payText(w.faces)}
						data-tut="way:{i}"
						onclick={() => onpick(i)}
					>
						{#each stacks(w) as s (s.colour)}
							<span class="stack">
								<TrainCard tiny={!wide} colour={s.colour} label={cardsText(s.colour, s.n)}>
									{#snippet stat()}{s.n}{/snippet}
								</TrainCard>
							</span>
						{/each}
					</button>
				</li>
			{/each}
		</ul>
		{#if !wide}{@render pay()}{/if}
	</div>
</MarginDock>

{#snippet pay()}
	<PromptAction {label} disabled={busy || !picked} tut="pay-now" onclick={onpay} />
{/snippet}

<style>
	.title {
		font: 700 1.05rem/1.2 var(--font-brand);
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
		gap: 0.5rem;
	}
	button {
		display: flex;
		width: 100%;
		gap: 0.7rem;
		border: 2px solid transparent;
		border-radius: 0.75rem;
		background: var(--dock-fill);
		padding: 0.6rem 0.8rem 0.5rem 0.6rem;
	}
	button:hover {
		border-color: var(--line-strong);
	}
	button[aria-checked='true'] {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	.warn {
		margin-bottom: 0.5rem;
		border-left: 5px solid var(--accent);
		border-radius: 0.4rem;
		background: var(--surface);
		padding: 0.35rem 0.55rem;
		font-size: 0.82rem;
		line-height: 1.35;
		text-shadow: none;
	}
	.stack {
		width: 5.4rem;
	}
	/* on a phone the ways to pay and the button share one line: the map stays in view above */
	.line {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.small {
		display: flex;
		min-width: 0;
		flex: 1;
		overflow-x: auto;
	}
	.small li {
		flex: none;
	}
	.small .stack {
		width: 3.3rem;
	}
	.small button {
		padding: 0.45rem 0.7rem 0.4rem 0.45rem;
	}
</style>
