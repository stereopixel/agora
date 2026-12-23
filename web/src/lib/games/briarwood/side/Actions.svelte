<!--
	What you can do, one button each: the marching edge while it can be done now, faded with its reason on a tap
	when it can't. Pressing one marks its glades on the woods; pressing it again lets go.
-->
<script lang="ts">
	import type { ActionItem } from '#lib/design/action.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import { tooltip } from '#lib/design/tooltip.js';

	let {
		items,
		chosen = false
	}: { items: ActionItem[]; /** One is in hand: the others hold still. */ chosen?: boolean } =
		$props();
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
				class:can={chosen && !a.why && !a.on}
				aria-pressed={a.on}
				aria-disabled={!!a.why}
				aria-label="{a.label}{a.why ? `: ${a.why}` : ''}"
				data-tut="act:{a.id}"
				onclick={() => press(a)}
				{@attach tooltip(a.why ?? a.help)}
			>
				{#if !a.why && !chosen}<ActMark radius={8} inset={1} />{/if}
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
		grid-template-columns: repeat(auto-fill, minmax(6.9rem, 1fr));
		gap: 0.35rem;
	}
	.act {
		position: relative;
		display: flex;
		width: 100%;
		height: 3rem;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid var(--line-strong);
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
	/* still pressable while another is in hand, without asking for it */
	.act.can {
		border-color: var(--accent);
	}
	.act.on {
		border-color: var(--accent);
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
		width: 1.55rem;
		height: 2.1rem;
		flex: none;
		place-items: center;
	}
	.pic img {
		width: 1.55rem;
		height: 2.1rem;
		object-fit: contain;
	}
	.words {
		display: grid;
		min-width: 0;
		line-height: 1.15;
	}
	.what {
		font-size: 0.8rem;
		font-weight: 750;
		letter-spacing: -0.02em;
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
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.act {
			height: 2.75rem;
		}
		.pic,
		.pic img {
			height: 1.8rem;
		}
		/* five or more: three across */
		.actions:has(li:nth-child(5)) {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.3rem;
		}
		.actions:has(li:nth-child(5)) .act {
			gap: 0.2rem;
			padding: 0 0.1rem 0 0.25rem;
		}
		.actions:has(li:nth-child(5)) :is(.pic, .pic img) {
			width: 1.05rem;
		}
		.actions:has(li:nth-child(5)) .what {
			font-size: 0.7rem;
			letter-spacing: -0.03em;
			line-height: 1.05;
		}
		.actions:has(li:nth-child(5)) .cost {
			font-size: 0.64rem;
			letter-spacing: -0.02em;
		}
	}
</style>
