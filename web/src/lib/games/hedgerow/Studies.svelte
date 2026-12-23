<!-- Your field studies, secret until the end: what each counts and pays, and how you stand. -->
<script lang="ts">
	import type { StudyView } from '#lib/engine/hedgerow.js';
	import { study } from './data.js';
	import Says from './Says.svelte';
	import Sign from './Sign.svelte';
	import { asks, pays } from './text.js';

	let { studies }: { studies: readonly StudyView[] } = $props();
</script>

<ul data-tut="studies">
	{#each studies as s (s.card)}
		{@const of = study(s.study)}
		<li data-study={s.study}>
			<span class="what">
				<b class="name">{of.name}</b>
				<span class="asks"><Says says={asks(of.ask)} /></span>
				<span class="pays num">{pays(of)}</span>
			</span>
			<span class="now num" title="You have {s.count}, worth {s.points}">
				<b>{s.points}<Sign of="point" /></b>
				<small>have {s.count}</small>
			</span>
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.35rem;
	}
	li {
		display: flex;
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
	small {
		font-size: 0.8125rem;
	}
</style>
