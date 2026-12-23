<!--
	What you can do, one button each: lit while it can be done now, faded with its reason on a tap
	when it can't. Pressing one marks its glades on the woods; pressing it again lets go.
-->
<script lang="ts">
	import type { ActionItem } from '#lib/design/action.js';
	import Icon from '#lib/design/Icon.svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import { tooltip } from '#lib/design/tooltip.js';

	let { items }: { items: ActionItem[] } = $props();
	const blocked = useBlockedFeedback(3200);
	function press(a: ActionItem) {
		if (a.why) return blocked.tell(a.id, a.why);
		blocked.clear();
		a.onclick();
	}
</script>

<ul class="actions" aria-label="What you can do">
	{#each items as a (a.id)}
		{@const told = blocked.told?.id === a.id ? blocked.told.text : null}
		<li>
			<button
				class="act"
				class:on={a.on}
				class:off={!!a.why}
				aria-pressed={a.on}
				aria-disabled={!!a.why}
				aria-label="{a.label}{a.why ? `: ${a.why}` : ''}"
				data-tut="act:{a.id}"
				onclick={() => press(a)}
				{@attach tooltip(a.why ?? a.help)}
			>
				<span class="pic" aria-hidden="true">
					{#if a.art}<img src={a.art} alt="" draggable="false" />{:else if a.icon}<Icon
							name={a.icon}
							size={20}
						/>{/if}
				</span>
				<span class="words" role={told ? 'status' : undefined}>
					{#if told}
						<span class="why">{told}</span>
					{:else}
						<span class="what">{a.label}</span>
						<span class="cost">
							{#if a.tokens}
								{#each a.tokens as t (t.id)}
									{t.need}{#if t.img}<img src={t.img} alt={t.label} />{/if}
								{/each}
							{/if}
							{a.note ?? ''}
						</span>
					{/if}
				</span>
			</button>
		</li>
	{/each}
</ul>

<style>
	.actions {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(7.6rem, 1fr));
		gap: 0.35rem;
	}
	.act {
		display: flex;
		width: 100%;
		height: 3rem;
		align-items: center;
		gap: 0.35rem;
		overflow: hidden;
		border: 2px solid var(--accent);
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0 0.3rem;
		text-align: left;
		color: var(--ink);
	}
	.act:hover {
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
	}
	.act:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.act.on {
		background: var(--accent);
		color: var(--accent-ink);
	}
	/* nothing to press: it keeps its place, quietly */
	.act.off {
		border: 1px solid var(--line);
		background: transparent;
		color: var(--ink-soft);
	}
	.act.off .pic {
		filter: grayscale(0.8);
		opacity: 0.55;
	}
	.pic {
		display: grid;
		width: 1.7rem;
		height: 2.2rem;
		flex: none;
		place-items: center;
	}
	.pic img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.words {
		display: grid;
		min-width: 0;
		line-height: 1.15;
	}
	.what {
		overflow: hidden;
		font-size: 0.82rem;
		font-weight: 750;
		letter-spacing: -0.01em;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cost {
		display: flex;
		align-items: center;
		gap: 0.2rem;
		overflow: hidden;
		font-size: 0.72rem;
		white-space: nowrap;
	}
	.cost img {
		width: 1rem;
		height: 1rem;
		object-fit: contain;
	}
	.why {
		font-size: 0.7rem;
		font-weight: 650;
		line-height: 1.15;
		color: var(--ink);
	}
</style>
