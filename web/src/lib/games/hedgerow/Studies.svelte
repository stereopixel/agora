<!-- Your field studies, secret until the end: what each counts and pays, and how you stand. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { StudyView } from '#lib/engine/hedgerow.js';
	import { study } from './data.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { asks, pays } from './text.js';

	interface Props {
		studies: readonly StudyView[];
		/** Setting up: one of them is kept. */
		picked?: number | null;
		onpick?: (card: number) => void;
	}
	let { studies, picked = null, onpick }: Props = $props();
</script>

<ul data-tut="studies">
	{#each studies as s (s.card)}
		{@const of = study(s.study)}
		{@const on = picked === s.card}
		<li data-study={s.study}>
			<svelte:element
				this={onpick ? 'button' : 'div'}
				role={onpick ? undefined : 'group'}
				class="study"
				class:on
				aria-pressed={onpick ? on : undefined}
				data-tut="study:{s.study}"
				onclick={onpick && (() => onpick(s.card))}
			>
				<span class="what">
					<b class="name">{of.name}</b>
					<span class="asks"><Says says={asks(of.ask)} /></span>
					<span class="pays num">{pays(of)}</span>
				</span>
				{#if onpick}
					<ActMark radius={8} inset={1} long still={on} />
				{:else}
					<span class="now num" title="You have {s.count}, worth {s.points}">
						<b>{s.points}<Sign of="point" /></b>
						<small>have {s.count}</small>
					</span>
				{/if}
			</svelte:element>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.35rem;
	}
	.study {
		position: relative;
		display: flex;
		width: 100%;
		text-align: left;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		border: 1.5px solid var(--hg-study);
		border-radius: 0.5rem;
		background: var(--hg-paper);
		padding: 0.2rem 0.5rem;
		color: var(--hg-ink);
		font-size: 0.8125rem;
		line-height: 1.25;
	}
	.study.on {
		background: var(--hg-now);
	}
	.what {
		min-width: 0;
	}
	.name {
		display: block;
		font: 800 0.95rem/1.2 var(--font-brand);
	}
	.asks {
		font-weight: 650;
	}
	.pays {
		display: block;
	}
	.now {
		display: grid;
		flex: none;
		justify-items: end;
	}
	.now b {
		display: inline-flex;
		align-items: center;
		font-size: 1.15rem;
	}
	/* a low window: name, ask and pay run on, so the hand gets the height */
	@media (min-width: 768px) and (max-height: 820px) {
		.what > * {
			display: inline;
		}
		.asks::after {
			content: ':';
		}
	}
	small {
		font-size: 0.8125rem;
	}
</style>
